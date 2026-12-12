import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { askAiHandler } from '../controllers/aiController';

export const aiRoutes = Router();

aiRoutes.use(authenticate);
aiRoutes.post('/ask', askAiHandler);
