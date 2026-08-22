import { AgentRunModel, IAgentRun } from './agentRun.model';
import { ProjectService } from '../projects/project.service';
import { NotFoundError } from '../../core/errors/custom.error';

export class AgentRunService {
  static async createRun(projectId: string, ownerId: string, agentType: string): Promise<IAgentRun> {
    // Verify ownership of the project first
    await ProjectService.getById(projectId, ownerId);

    const run = await AgentRunModel.create({
      projectId,
      agentType,
      status: 'pending',
    });
    return run;
  }

  static async getRunsByProject(projectId: string, ownerId: string): Promise<IAgentRun[]> {
    // Verify ownership
    await ProjectService.getById(projectId, ownerId);
    
    return AgentRunModel.find({ projectId }).sort({ createdAt: 1 });
  }

  static async getRunById(runId: string, projectId: string, ownerId: string): Promise<IAgentRun> {
    // Verify ownership
    await ProjectService.getById(projectId, ownerId);

    const run = await AgentRunModel.findOne({ _id: runId, projectId });
    if (!run) {
      throw new NotFoundError('Agent Run not found for this project');
    }
    return run;
  }

  static async updateRunStatus(
    runId: string, 
    projectId: string, 
    ownerId: string, 
    status: IAgentRun['status'], 
    resultPayload?: any
  ): Promise<IAgentRun> {
    const run = await this.getRunById(runId, projectId, ownerId);
    
    run.status = status;
    if (resultPayload) {
      run.resultPayload = resultPayload;
    }

    if (status === 'running' && !run.startedAt) {
      run.startedAt = new Date();
    }
    if ((status === 'completed' || status === 'failed') && !run.completedAt) {
      run.completedAt = new Date();
    }

    await run.save();
    return run;
  }
}
