import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import app from '../src/index';
import { UserModel } from '../src/features/users/user.model';
import { ProjectModel } from '../src/features/projects/project.model';
import jwt from 'jsonwebtoken';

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
  await ProjectModel.deleteMany({});
});

describe('Project Endpoints', () => {
  const secret = process.env.JWT_SECRET || 'super_secret_jwt_key';
  
  const createAuthUser = async (email: string) => {
    const user = await UserModel.create({
      email,
      passwordHash: 'hashed_password',
      role: 'user',
    });
    const token = jwt.sign({ userId: user.id, role: user.role }, secret);
    return { user, token };
  };

  it('should create a project and retrieve it', async () => {
    const { token } = await createAuthUser('user1@contexml.com');

    // Create
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Gym App', description: 'Tracks gym sessions' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.project).toHaveProperty('name', 'Gym App');

    const projectId = createRes.body.project._id;

    // Retrieve single
    const getRes = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.project).toHaveProperty('name', 'Gym App');
  });

  it('should enforce ownership - User A cannot see User B project', async () => {
    const userA = await createAuthUser('userA@contexml.com');
    const userB = await createAuthUser('userB@contexml.com');

    // User A creates project
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({ name: 'Secret App A' });

    const projectId = createRes.body.project._id;

    // User B tries to read project
    const getRes = await request(app)
      .get(`/api/projects/${projectId}`)
      .set('Authorization', `Bearer ${userB.token}`);

    expect(getRes.status).toBe(403);
    expect(getRes.body).toHaveProperty('error', 'You do not have permission to access this project');
  });

  it('should reject malformed payloads', async () => {
    const { token } = await createAuthUser('user@contexml.com');

    // Missing 'name' field
    const createRes = await request(app)
      .post('/api/projects')
      .set('Authorization', `Bearer ${token}`)
      .send({ description: 'No name given' });

    expect(createRes.status).toBe(400);
    expect(createRes.body).toHaveProperty('error', 'Validation Error');
  });
});
