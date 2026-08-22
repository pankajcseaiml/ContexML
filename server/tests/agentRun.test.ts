import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import app from '../src/index';
import { UserModel } from '../src/features/users/user.model';
import { ProjectModel } from '../src/features/projects/project.model';
import { AgentRunModel } from '../src/features/agents/agentRun.model';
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
  await AgentRunModel.deleteMany({});
});

describe('AgentRun Endpoints', () => {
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

  it('should create and retrieve an agent run for a project', async () => {
    const { user, token } = await createAuthUser('user@contexml.com');
    const project = await ProjectModel.create({
      name: 'Test Project',
      ownerId: user.id,
    });

    // Create Run
    const createRes = await request(app)
      .post(`/api/projects/${project.id}/runs`)
      .set('Authorization', `Bearer ${token}`)
      .send({ agentType: 'Analyst' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.run).toHaveProperty('agentType', 'Analyst');
    expect(createRes.body.run).toHaveProperty('status', 'pending');

    // Retrieve Runs
    const getRes = await request(app)
      .get(`/api/projects/${project.id}/runs`)
      .set('Authorization', `Bearer ${token}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.runs).toBeInstanceOf(Array);
    expect(getRes.body.runs.length).toBe(1);
    expect(getRes.body.runs[0].agentType).toBe('Analyst');
  });
});
