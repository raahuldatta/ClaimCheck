import { Router } from 'express';
import { authenticate } from '../middleware/authenticate';
import { requireAdmin } from '../middleware/requireAdmin';
import { createEventHandler } from '../controllers/eventController';

export const eventRoutes = Router();

eventRoutes.post('/', authenticate, requireAdmin, createEventHandler);
