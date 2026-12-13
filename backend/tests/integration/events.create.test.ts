import request from 'supertest';
import { Prisma, Role } from '@prisma/client';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';
import * as tmdbClient from '../../src/lib/tmdbClient';

jest.mock('../../src/lib/tmdbClient');
const mockSearchMovie = tmdbClient.searchMovie as jest.MockedFunction<typeof tmdbClient.searchMovie>;

const validEvent = {
  eventCode: 'ROCK-2027-01',
  name: 'Rock Fest',
  venue: 'City Arena',
  category: 'concert',
  dateTime: '2027-06-01T19:00:00.000Z',
  price: 49.99,
  seatsAvailable: 200,
};

describe('POST /api/events', () => {
  beforeEach(async () => {
    await resetDb();
    mockSearchMovie.mockReset();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('allows an admin to create an event', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(validEvent);

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      eventCode: validEvent.eventCode,
      name: validEvent.name,
      seatsAvailable: validEvent.seatsAvailable,
    });
    expect(res.body.id).toBeDefined();
  });

  it('accepts an optional city and persists it', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, city: 'Mumbai' });

    expect(res.status).toBe(201);
    expect(res.body.city).toBe('Mumbai');
  });

  it('defaults city to null when omitted', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(validEvent);

    expect(res.status).toBe(201);
    expect(res.body.city).toBeNull();
  });

  it('rejects an unauthenticated request with 401', async () => {
    const res = await request(app).post('/api/events').send(validEvent);
    expect(res.status).toBe(401);
  });

  it('rejects a non-admin user with 403', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send(validEvent);

    expect(res.status).toBe(403);
  });

  it('rejects a duplicate event code with 409 and a clear error', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    await request(app).post('/api/events').set('Authorization', `Bearer ${token}`).send(validEvent);

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, name: 'Rock Fest 2' });

    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/event code/i);
  });

  it('returns a clear conflict if a duplicate event code is detected by the database during a race', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    const uniqueError = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: 'test',
    });
    const createSpy = jest.spyOn(prisma.event, 'create').mockRejectedValue(uniqueError);

    try {
      const res = await request(app)
        .post('/api/events')
        .set('Authorization', `Bearer ${token}`)
        .send(validEvent);

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/event code/i);
    } finally {
      createSpy.mockRestore();
    }
  });

  it('rejects missing required fields with 400', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, name: undefined });

    expect(res.status).toBe(400);
  });

  it('rejects a negative price with 400', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, price: -5 });

    expect(res.status).toBe(400);
  });

  it('rejects a negative seatsAvailable with 400', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, seatsAvailable: -1 });

    expect(res.status).toBe(400);
  });

  it('fetches poster/overview/rating from TMDB for a movie event', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    mockSearchMovie.mockResolvedValue({
      posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
      backdropUrl: null,
      overview: 'A thrilling movie.',
      rating: 7.2,
      voteCount: 1200,
      popularity: 85.3,
      genres: 'Action, Adventure',
      runtimeMinutes: 150,
      releaseDate: '2026-12-15',
      tagline: 'Meet your doom.',
      originalTitle: 'Avengers: Doomsday',
      originalLanguage: 'en',
      status: 'Released',
      imdbId: 'tt1234567',
      directorName: null,
      directorPhotoUrl: null,
      cast: [],
    });

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, eventCode: 'MOV-TMDB-1', category: 'movie', name: 'Avengers: Doomsday' });

    expect(res.status).toBe(201);
    expect(mockSearchMovie).toHaveBeenCalledWith('Avengers: Doomsday');
    expect(res.body).toMatchObject({
      posterUrl: 'https://image.tmdb.org/t/p/w500/poster.jpg',
      overview: 'A thrilling movie.',
      tmdbRating: 7.2,
      tmdbGenres: 'Action, Adventure',
      runtimeMinutes: 150,
      releaseDate: '2026-12-15',
      tagline: 'Meet your doom.',
    });
  });

  it('leaves poster/overview/rating null when TMDB has no match, without failing creation', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    mockSearchMovie.mockResolvedValue(null);

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, eventCode: 'MOV-TMDB-2', category: 'movie', name: 'A Totally Made-Up Movie' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ posterUrl: null, overview: null, tmdbRating: null });
  });

  it('leaves poster/overview/rating null, without failing creation, when the TMDB lookup throws', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');
    mockSearchMovie.mockRejectedValue(new Error('network error'));

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, eventCode: 'MOV-TMDB-3', category: 'movie', name: 'Any Movie' });

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ posterUrl: null, overview: null, tmdbRating: null });
  });

  it('never calls TMDB for a non-movie category', async () => {
    const { token } = await createUserAndToken(Role.ADMIN, 'admin');

    const res = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...validEvent, eventCode: 'MOV-TMDB-4', category: 'concert' });

    expect(res.status).toBe(201);
    expect(mockSearchMovie).not.toHaveBeenCalled();
  });
});
