import { Response, NextFunction } from 'express';
import { ProjectService } from './project.service';
import { AuthRequest } from '../../middlewares/auth.middleware';

export class ProjectController {
  static async create(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { name, description } = req.body;
      const ownerId = req.user!.userId;
      
      const project = await ProjectService.create(name, description, ownerId);
      return res.status(201).json({ message: 'Project created', project });
    } catch (error) {
      next(error);
    }
  }

  static async getAll(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const ownerId = req.user!.userId;
      const projects = await ProjectService.getAll(ownerId);
      return res.status(200).json({ projects });
    } catch (error) {
      next(error);
    }
  }

  static async getById(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const ownerId = req.user!.userId;
      const project = await ProjectService.getById(id, ownerId);
      return res.status(200).json({ project });
    } catch (error) {
      next(error);
    }
  }

  static async update(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const ownerId = req.user!.userId;
      const updates = req.body;
      
      const project = await ProjectService.update(id, ownerId, updates);
      return res.status(200).json({ message: 'Project updated', project });
    } catch (error) {
      next(error);
    }
  }

  static async delete(req: AuthRequest, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      const ownerId = req.user!.userId;
      
      await ProjectService.delete(id, ownerId);
      return res.status(200).json({ message: 'Project deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
}
