import { Router } from 'express';
import { registerHandler } from '../controllers/authController';

export const authRoutes = Router();

authRoutes.post('/register', registerHandler);
