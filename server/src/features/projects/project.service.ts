import { ProjectModel, IProject } from './project.model';
import { NotFoundError, ForbiddenError } from '../../core/errors/custom.error';

export class ProjectService {
  static async create(name: string, description: string, ownerId: string): Promise<IProject> {
    const project = await ProjectModel.create({
      name,
      description,
      ownerId,
    });
    return project;
  }

  static async getAll(ownerId: string): Promise<IProject[]> {
    return ProjectModel.find({ ownerId }).sort({ createdAt: -1 });
  }

  static async getById(projectId: string, ownerId: string): Promise<IProject> {
    const project = await ProjectModel.findById(projectId);
    if (!project) {
      throw new NotFoundError('Project not found');
    }
    if (project.ownerId.toString() !== ownerId) {
      throw new ForbiddenError('You do not have permission to access this project');
    }
    return project;
  }

  static async update(projectId: string, ownerId: string, updates: Partial<IProject>): Promise<IProject> {
    const project = await this.getById(projectId, ownerId);
    
    if (updates.name) project.name = updates.name;
    if (updates.description) project.description = updates.description;
    if (updates.status) project.status = updates.status;

    await project.save();
    return project;
  }

  static async delete(projectId: string, ownerId: string): Promise<void> {
    const project = await this.getById(projectId, ownerId);
    await project.deleteOne();
  }
}
