import 'dotenv/config';
import { app } from '../src/app';

// Vercel's Node runtime accepts any (req, res) => void handler - an
// Express app already is one, so no adapter is needed. vercel.json
// rewrites every request here; app.ts's own routing takes it from there.
export default app;
