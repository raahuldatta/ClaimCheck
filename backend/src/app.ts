import express from 'express';
import cors from 'cors';
import { authRoutes } from './routes/authRoutes';
import { eventRoutes } from './routes/eventRoutes';
import { publicEventRoutes } from './routes/publicEventRoutes';
import { publicMovieRoutes } from './routes/publicMovieRoutes';
import { bookingRoutes } from './routes/bookingRoutes';
import { aiRoutes } from './routes/aiRoutes';
import { paymentRoutes } from './routes/paymentRoutes';
import { stripeWebhookHandler } from './controllers/paymentController';
import { errorHandler } from './middleware/errorHandler';

export const app = express();

app.use(cors());

// Stripe signs the exact raw request body, so this route needs it
// unparsed - it's registered before express.json() runs on everything
// else, and parses its own body with express.raw() instead.
app.post('/api/payments/webhook', express.raw({ type: 'application/json' }), stripeWebhookHandler);

app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/public/events', publicEventRoutes);
app.use('/api/public/movies', publicMovieRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/payments', paymentRoutes);

app.use(errorHandler);
