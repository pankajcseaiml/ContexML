import { MemoryChunkModel, IMemoryChunk } from './memory.model';
import Redis from 'ioredis';

// Exported for testing so we can inject a mock client
export let redisClient = new Redis(process.env.REDIS_URI || 'redis://localhost:6379');

export class MemoryService {
  // Long-Term Memory (MongoDB)
  
  static async writeLongTermContext(
    projectId: string,
    content: string,
    chunkType: IMemoryChunk['chunkType'],
    metadata: Record<string, any> = {},
    runId?: string
  ): Promise<IMemoryChunk> {
    const chunk = await MemoryChunkModel.create({
      projectId,
      runId,
      content,
      chunkType,
      metadata,
    });
    return chunk;
  }

  static async getContextByProject(projectId: string): Promise<IMemoryChunk[]> {
    return MemoryChunkModel.find({ projectId }).sort({ createdAt: 1 });
  }

  /**
   * Mock Semantic Search:
   * Real implementation would use MongoDB Atlas Vector Search or pgvector.
   * Locally, we fall back to a MongoDB text search or regex matching.
   */
  static async searchSemanticContext(projectId: string, query: string, limit = 5): Promise<IMemoryChunk[]> {
    // Basic text search fallback
    return MemoryChunkModel.find(
      { 
        projectId, 
        $text: { $search: query } 
      },
      { score: { $meta: 'textScore' } }
    )
    .sort({ score: { $meta: 'textScore' } })
    .limit(limit);
  }

  // Short-Term Memory (Redis)
  
  static async setShortTermContext(projectId: string, runId: string, key: string, value: any, ttlSeconds: number = 3600): Promise<void> {
    const redisKey = `project:${projectId}:run:${runId}:${key}`;
    await redisClient.set(redisKey, JSON.stringify(value), 'EX', ttlSeconds);
  }

  static async getShortTermContext(projectId: string, runId: string, key: string): Promise<any | null> {
    const redisKey = `project:${projectId}:run:${runId}:${key}`;
    const result = await redisClient.get(redisKey);
    return result ? JSON.parse(result) : null;
  }
}
