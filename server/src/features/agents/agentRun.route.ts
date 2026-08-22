import { Router } from 'express';
import { z } from 'zod';
import { AgentRunController } from './agentRun.controller';
import { requireAuth } from '../../middlewares/auth.middleware';
import { validate } from '../../middlewares/validate.middleware';

// Note: This router should be mounted at /api/projects/:projectId/runs
const router = Router({ mergeParams: true });

const createRunSchema = z.object({
  body: z.object({
    agentType: z.string().min(1, 'Agent type is required'),
  }),
});

const updateRunSchema = z.object({
  body: z.object({
    status: z.enum(['pending', 'running', 'completed', 'failed']),
    resultPayload: z.any().optional(),
  }),
});

router.use(requireAuth);

router.post('/', validate(createRunSchema), AgentRunController.create);
router.get('/', AgentRunController.getByProject);
router.get('/:runId', AgentRunController.getById);
router.patch('/:runId', validate(updateRunSchema), AgentRunController.updateStatus);

export default router;
