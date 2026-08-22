import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import app from '../src/index';
import { UserModel } from '../src/features/users/user.model';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  await mongoose.connect(uri);
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  await UserModel.deleteMany({});
});

describe('Auth Endpoints', () => {
  const testUser = {
    email: 'test@contexml.com',
    password: 'password123'
  };

  it('should sign up a new user', async () => {
    const res = await request(app)
      .post('/api/auth/signup')
      .send(testUser);

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('message', 'User created successfully');
    expect(res.body.user).toHaveProperty('email', testUser.email);
    expect(res.body.user).toHaveProperty('id');
    expect(res.body.user).toHaveProperty('role', 'user');

    const dbUser = await UserModel.findOne({ email: testUser.email });
    expect(dbUser).toBeTruthy();
  });

  it('should not sign up with an existing email', async () => {
    await UserModel.create({
      email: testUser.email,
      passwordHash: 'hashed_password' // mock
    });

    const res = await request(app)
      .post('/api/auth/signup')
      .send(testUser);

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error', 'Email already in use');
  });

  it('should login an existing user and return tokens', async () => {
    // Signup first
    await request(app).post('/api/auth/signup').send(testUser);

    // Login
    const res = await request(app)
      .post('/api/auth/login')
      .send(testUser);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('accessToken');
    expect(res.body).toHaveProperty('refreshToken');
    expect(res.body.user).toHaveProperty('email', testUser.email);
  });

  it('should refresh tokens', async () => {
    await request(app).post('/api/auth/signup').send(testUser);
    const loginRes = await request(app).post('/api/auth/login').send(testUser);

    const res = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: loginRes.body.refreshToken });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('accessToken');
    expect(res.body).toHaveProperty('refreshToken');
  });
});
