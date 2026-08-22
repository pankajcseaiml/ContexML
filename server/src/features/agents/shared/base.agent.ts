import { AgentRunService } from '../agentRun.service';
import { IAgentRun } from '../agentRun.model';
import { MemoryService } from '../../memory/memory.service';

export abstract class BaseAgent {
  protected projectId: string;
  protected runId: string;
  protected ownerId: string;

  constructor(projectId: string, runId: string, ownerId: string) {
    this.projectId = projectId;
    this.runId = runId;
    this.ownerId = ownerId;
  }

  /**
   * Main entry point for the agent execution
   */
  public async execute(): Promise<void> {
    try {
      await AgentRunService.updateRunStatus(this.runId, this.projectId, this.ownerId, 'running');
      
      const payload = await this.run();
      
      await AgentRunService.updateRunStatus(this.runId, this.projectId, this.ownerId, 'completed', payload);
    } catch (error: any) {
      console.error(`Agent execution failed for run ${this.runId}:`, error);
      await AgentRunService.updateRunStatus(this.runId, this.projectId, this.ownerId, 'failed', { error: error.message });
      throw error;
    }
  }

  /**
   * The core logic to be implemented by child agents
   * Returns a payload that is stored on the AgentRun completion
   */
  protected abstract run(): Promise<any>;

  protected async readMemory(query: string, limit = 5) {
    return MemoryService.searchSemanticContext(this.projectId, query, limit);
  }

  protected async writeMemory(content: string, type: any, metadata: any = {}) {
    return MemoryService.writeLongTermContext(this.projectId, content, type, metadata, this.runId);
  }
}
