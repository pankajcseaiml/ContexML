import mongoose, { Document, Schema } from 'mongoose';

export interface IMemoryChunk extends Document {
  projectId: mongoose.Types.ObjectId;
  runId?: mongoose.Types.ObjectId;
  content: string;
  metadata: Record<string, any>;
  chunkType: 'code' | 'doc' | 'architecture' | 'discussion' | 'requirement';
  createdAt: Date;
  updatedAt: Date;
}

const MemoryChunkSchema: Schema = new Schema(
  {
    projectId: {
      type: Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
      index: true,
    },
    runId: {
      type: Schema.Types.ObjectId,
      ref: 'AgentRun',
      index: true,
    },
    content: {
      type: String,
      required: true,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: {},
    },
    chunkType: {
      type: String,
      enum: ['code', 'doc', 'architecture', 'discussion', 'requirement'],
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// We add a text index on content to support basic semantic/text search locally
MemoryChunkSchema.index({ content: 'text' });

export const MemoryChunkModel = mongoose.model<IMemoryChunk>('MemoryChunk', MemoryChunkSchema);
