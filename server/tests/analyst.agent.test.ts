import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { AnalystAgent } from '../src/features/agents/analyst/analyst.agent';
import { ProjectModel } from '../src/features/projects/project.model';
import { AgentRunModel } from '../src/features/agents/agentRun.model';
import { MemoryChunkModel } from '../src/features/memory/memory.model';
import { LLMGatewayService } from '../src/features/llm-gateway/llm.service';

vi.mock('../src/features/llm-gateway/llm.service');
vi.mock('ioredis', () => ({ default: require('ioredis-mock') }));

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  await mongoose.connect(uri);
  await MemoryChunkModel.syncIndexes();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  await ProjectModel.deleteMany({});
  await AgentRunModel.deleteMany({});
  await MemoryChunkModel.deleteMany({});
  vi.clearAllMocks();
});

describe('AnalystAgent', () => {
  const ownerId = new mongoose.Types.ObjectId().toHexString();

  it('should successfully execute and write requirement spec to memory', async () => {
    // 1. Setup mock data
    const project = await ProjectModel.create({
      name: 'Gym Tracker',
      description: 'App for tracking gym workouts',
      ownerId,
    });

    const run = await AgentRunModel.create({
      projectId: project.id,
      agentType: 'Analyst',
    });

    // 2. Mock LLM Response
    const mockSpec = {
      projectTitle: 'Gym Tracker App',
      targetAudience: ['Gym goers'],
      coreFeatures: [{ feature: 'Logging', description: 'Log sets and reps' }],
      nonFunctionalRequirements: ['Fast']
    };
    (LLMGatewayService.generate as any).mockResolvedValue(JSON.stringify(mockSpec));

    // 3. Run Agent
    const agent = new AnalystAgent(project.id, run.id, ownerId);
    await agent.execute();

    // 4. Verify Run Status updated
    const updatedRun = await AgentRunModel.findById(run.id);
    expect(updatedRun?.status).toBe('completed');
    expect(updatedRun?.resultPayload?.requirementSpec).toEqual(mockSpec);

    // 5. Verify Memory written
    const chunks = await MemoryChunkModel.find({ projectId: project.id, chunkType: 'requirement' });
    expect(chunks.length).toBe(1);
    const savedSpec = JSON.parse(chunks[0].content);
    expect(savedSpec.projectTitle).toBe('Gym Tracker App');
  });

  it('should fail and update status if LLM returns invalid JSON', async () => {
    const project = await ProjectModel.create({ name: 'Gym', ownerId });
    const run = await AgentRunModel.create({ projectId: project.id, agentType: 'Analyst' });

    (LLMGatewayService.generate as any).mockResolvedValue('This is not JSON');

    const agent = new AnalystAgent(project.id, run.id, ownerId);
    
    await expect(agent.execute()).rejects.toThrow('LLM did not return valid JSON');

    const updatedRun = await AgentRunModel.findById(run.id);
    expect(updatedRun?.status).toBe('failed');
    expect(updatedRun?.resultPayload?.error).toContain('JSON');
  });
});
