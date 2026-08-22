import mongoose, { Document, Schema } from 'mongoose';

export interface IAgentRun extends Document {
  projectId: mongoose.Types.ObjectId;
  agentType: string; // e.g., 'Analyst', 'Architect', etc.
  status: 'pending' | 'running' | 'completed' | 'failed';
  resultPayload?: any;
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AgentRunSchema: Schema = new Schema(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    agentType: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'running', 'completed', 'failed'],
      default: 'pending',
    },
    resultPayload: {
      type: Schema.Types.Mixed,
    },
    startedAt: {
      type: Date,
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

export const AgentRunModel = mongoose.model<IAgentRun>('AgentRun', AgentRunSchema);
