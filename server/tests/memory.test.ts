import { describe, it, expect, beforeAll, afterAll, afterEach, vi } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { MemoryService, redisClient } from '../src/features/memory/memory.service';
import { MemoryChunkModel } from '../src/features/memory/memory.model';

// Mock the ioredis module
vi.mock('ioredis', () => ({
  default: require('ioredis-mock')
}));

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
  redisClient.quit();
});

afterEach(async () => {
  await MemoryChunkModel.deleteMany({});
  await redisClient.flushall();
});

describe('MemoryService', () => {
  const projectIdA = new mongoose.Types.ObjectId().toHexString();
  const projectIdB = new mongoose.Types.ObjectId().toHexString();
  const runId = new mongoose.Types.ObjectId().toHexString();

  it('should write and retrieve long-term context from MongoDB', async () => {
    await MemoryService.writeLongTermContext(
      projectIdA,
      'This is a test architectural decision.',
      'architecture',
      { author: 'ArchitectAgent' },
      runId
    );

    const chunks = await MemoryService.getContextByProject(projectIdA);
    expect(chunks.length).toBe(1);
    expect(chunks[0].content).toBe('This is a test architectural decision.');
    expect(chunks[0].chunkType).toBe('architecture');
    expect(chunks[0].metadata).toHaveProperty('author', 'ArchitectAgent');
  });

  it('should isolate long-term memory between projects', async () => {
    await MemoryService.writeLongTermContext(projectIdA, 'Project A content', 'doc');
    await MemoryService.writeLongTermContext(projectIdB, 'Project B content', 'doc');

    const chunksA = await MemoryService.getContextByProject(projectIdA);
    expect(chunksA.length).toBe(1);
    expect(chunksA[0].content).toBe('Project A content');

    const chunksB = await MemoryService.getContextByProject(projectIdB);
    expect(chunksB.length).toBe(1);
    expect(chunksB[0].content).toBe('Project B content');
  });

  it('should write and retrieve short-term context from Redis', async () => {
    await MemoryService.setShortTermContext(projectIdA, runId, 'workingDraft', { code: 'console.log("hello");' });

    const retrieved = await MemoryService.getShortTermContext(projectIdA, runId, 'workingDraft');
    expect(retrieved).toEqual({ code: 'console.log("hello");' });
  });

  it('should fallback to text search for semantic retrieval', async () => {
    await MemoryService.writeLongTermContext(projectIdA, 'The app should have a dark mode toggle', 'requirement');
    await MemoryService.writeLongTermContext(projectIdA, 'User authentication uses JWT', 'architecture');
    await MemoryService.writeLongTermContext(projectIdB, 'Dark mode is not needed here', 'requirement');

    // Search for "dark mode" in Project A
    const results = await MemoryService.searchSemanticContext(projectIdA, 'dark mode');
    
    expect(results.length).toBeGreaterThan(0);
    // Should only contain project A's content, and prioritize the exact match (though simple text search will just find the token)
    expect(results.every(r => r.projectId.toString() === projectIdA)).toBe(true);
    expect(results[0].content).toContain('dark mode');
  });
});
