import request from 'supertest';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';
import { Role } from '@prisma/client';
import * as llmClient from '../../src/lib/llmClient';
import * as allEventsClient from '../../src/lib/allEventsClient';

jest.mock('../../src/lib/llmClient');
jest.mock('../../src/lib/allEventsClient');
const mockChatComplete = llmClient.chatComplete as jest.MockedFunction<typeof llmClient.chatComplete>;
const mockFetchExternal = allEventsClient.fetchExternalEvents as jest.MockedFunction<
  typeof allEventsClient.fetchExternalEvents
>;

async function seedEvents() {
  await prisma.event.createMany({
    data: [
      {
        eventCode: 'MUM-ROCK-1',
        name: 'Harbor Lights',
        venue: 'The Crescent',
        city: 'Mumbai',
        category: 'concert',
        dateTime: new Date('2027-03-01T20:00:00.000Z'),
        price: 1500,
        seatsAvailable: 100,
      },
      {
        eventCode: 'BLR-CONF-1',
        name: 'Founders Summit',
        venue: 'Civic Hall',
        city: 'Bangalore',
        category: 'conference',
        dateTime: new Date('2027-05-01T09:00:00.000Z'),
        price: 5000,
        seatsAvailable: 300,
      },
      {
        eventCode: 'MUM-SPORT-1',
        name: 'City Derby',
        venue: 'Grand Stadium',
        city: 'Mumbai',
        category: 'sports',
        dateTime: new Date('2027-06-01T18:00:00.000Z'),
        price: 800,
        seatsAvailable: 5000,
      },
    ],
  });
}

describe('POST /api/ai/ask', () => {
  beforeEach(async () => {
    await resetDb();
    mockChatComplete.mockReset();
    mockFetchExternal.mockReset();
    mockFetchExternal.mockResolvedValue([]);
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('requires authentication', async () => {
    const res = await request(app).post('/api/ai/ask').send({ message: 'concerts in Mumbai' });
    expect(res.status).toBe(401);
  });

  it('requires a non-empty message', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');

    const res = await request(app).post('/api/ai/ask').set('Authorization', `Bearer ${token}`).send({ message: '' });

    expect(res.status).toBe(400);
    expect(mockChatComplete).not.toHaveBeenCalled();
  });

  it('extracts filters from the model and returns only matching events from the database', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedEvents();
    mockChatComplete.mockResolvedValue('{"city": "Mumbai"}');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'What events are happening in Mumbai?' });

    expect(res.status).toBe(200);
    expect(res.body.filters).toEqual({ city: 'Mumbai' });
    expect(res.body.events).toHaveLength(2);
    expect(res.body.events.map((e: { city: string }) => e.city)).toEqual(['Mumbai', 'Mumbai']);
    expect(res.body.reply).toMatch(/Mumbai/);
  });

  it('ignores fields the model invents outside the known schema', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedEvents();
    mockChatComplete.mockResolvedValue('{"city": "Bangalore", "mood": "exciting", "category": "not-a-real-category"}');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'Something exciting in Bangalore' });

    expect(res.status).toBe(200);
    expect(res.body.filters).toEqual({ city: 'Bangalore' });
    expect(res.body.events).toHaveLength(1);
  });

  it('tolerates a model reply wrapped in prose or a markdown fence', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedEvents();
    mockChatComplete.mockResolvedValue('Sure, here you go:\n```json\n{"category": "sports"}\n```');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'any sports on?' });

    expect(res.status).toBe(200);
    expect(res.body.filters).toEqual({ category: 'sports' });
    expect(res.body.events).toHaveLength(1);
  });

  it('degrades to an unfiltered search when the model reply is unparseable, instead of failing the request', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedEvents();
    mockChatComplete.mockResolvedValue('not json at all');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: "what's on?" });

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(3);
    expect(res.body.reply).toMatch(/trouble understanding/i);
  });

  it('degrades to an unfiltered search when the upstream call fails', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedEvents();
    mockChatComplete.mockRejectedValue(new llmClient.AiUpstreamError('boom'));

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'concerts please' });

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(3);
  });

  it('responds 503 when the AI provider is not configured', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    mockChatComplete.mockRejectedValue(new llmClient.AiNotConfiguredError('no key'));

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'concerts please' });

    expect(res.status).toBe(503);
    expect(res.body.error).toMatch(/not configured/i);
  });

  it('replies clearly when nothing matches', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    mockChatComplete.mockResolvedValue('{"city": "Nowhereville"}');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'anything in Nowhereville?' });

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(0);
    expect(res.body.reply).toMatch(/couldn't find/i);
  });

  it('supplements thin local results with AllEvents.in for a named city', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedEvents(); // Mumbai has 2 local events - below the thin-results threshold
    mockChatComplete.mockResolvedValue('{"city": "Mumbai"}');
    mockFetchExternal.mockResolvedValue([
      {
        externalId: 'ext-1',
        name: 'Live Jazz Night',
        url: 'https://allevents.in/mumbai/live-jazz-night/ext-1',
        venue: 'Blue Frog',
        city: 'Mumbai',
        startAt: '2027-01-01T20:00:00+05:30',
        category: 'concerts',
        priceLabel: 'INR 500',
        isFree: false,
      },
    ]);

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'what events are happening in Mumbai?' });

    expect(res.status).toBe(200);
    expect(mockFetchExternal).toHaveBeenCalledWith({ city: 'Mumbai', category: undefined });
    expect(res.body.externalEvents).toHaveLength(1);
    expect(res.body.externalEvents[0].name).toBe('Live Jazz Night');
    expect(res.body.reply).toMatch(/AllEvents\.in/);
  });

  it('does not spend an AllEvents credit when local results already meet the threshold', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedEvents();
    await prisma.event.create({
      data: {
        eventCode: 'MUM-EXTRA-1',
        name: 'Extra Mumbai Event',
        venue: 'Some Hall',
        city: 'Mumbai',
        category: 'concert',
        dateTime: new Date('2027-04-01T20:00:00.000Z'),
        price: 100,
        seatsAvailable: 10,
      },
    });
    mockChatComplete.mockResolvedValue('{"city": "Mumbai"}');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'what events are happening in Mumbai?' });

    expect(res.status).toBe(200);
    expect(res.body.events.length).toBeGreaterThanOrEqual(3);
    expect(mockFetchExternal).not.toHaveBeenCalled();
    expect(res.body.externalEvents).toEqual([]);
  });

  it('does not call AllEvents when the query has no city', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    mockChatComplete.mockResolvedValue('{"category": "concert"}');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'any concerts anywhere?' });

    expect(res.status).toBe(200);
    expect(mockFetchExternal).not.toHaveBeenCalled();
  });
});
