import { Response, NextFunction } from 'express';
import { AgentRunService } from './agentRun.service';
import { AuthRequest } from '../../middlewares/auth.middleware';

export class AgentRunController {
  static async create(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;
      const { agentType } = req.body;
      const ownerId = req.user!.userId;
      
      const run = await AgentRunService.createRun(projectId, ownerId, agentType);
      return res.status(201).json({ message: 'Agent run created', run });
    } catch (error) {
      next(error);
    }
  }

  static async getByProject(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { projectId } = req.params;
      const ownerId = req.user!.userId;
      
      const runs = await AgentRunService.getRunsByProject(projectId, ownerId);
      return res.status(200).json({ runs });
    } catch (error) {
      next(error);
    }
  }

  static async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { projectId, runId } = req.params;
      const ownerId = req.user!.userId;
      
      const run = await AgentRunService.getRunById(runId, projectId, ownerId);
      return res.status(200).json({ run });
    } catch (error) {
      next(error);
    }
  }

  static async updateStatus(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { projectId, runId } = req.params;
      const ownerId = req.user!.userId;
      const { status, resultPayload } = req.body;
      
      const run = await AgentRunService.updateRunStatus(runId, projectId, ownerId, status, resultPayload);
      return res.status(200).json({ message: 'Agent run updated', run });
    } catch (error) {
      next(error);
    }
  }
}
