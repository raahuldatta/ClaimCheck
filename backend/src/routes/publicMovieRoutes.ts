import { Router } from 'express';
import { listMovieRegionsHandler, listUpcomingMoviesHandler } from '../controllers/movieController';

export const publicMovieRoutes = Router();

publicMovieRoutes.get('/regions', listMovieRegionsHandler);
publicMovieRoutes.get('/upcoming', listUpcomingMoviesHandler);
