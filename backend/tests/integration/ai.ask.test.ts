import request from 'supertest';
import { app } from '../../src/app';
import { resetDb } from '../helpers/resetDb';
import { prisma } from '../../src/lib/prisma';
import { createUserAndToken } from '../helpers/testAuth';
import { Role } from '@prisma/client';
import * as llmClient from '../../src/lib/llmClient';
import * as tavilyClient from '../../src/lib/tavilyClient';

jest.mock('../../src/lib/llmClient');
jest.mock('../../src/lib/tavilyClient', () => ({
  __esModule: true,
  isTavilyConfigured: jest.fn(),
  searchWeb: jest.fn(),
  TavilyNotConfiguredError: class extends Error {},
}));
const mockChatComplete = llmClient.chatComplete as jest.MockedFunction<typeof llmClient.chatComplete>;
const mockSearchWeb = tavilyClient.searchWeb as jest.MockedFunction<typeof tavilyClient.searchWeb>;
const mockIsTavilyConfigured = tavilyClient.isTavilyConfigured as jest.MockedFunction<
  typeof tavilyClient.isTavilyConfigured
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
    mockSearchWeb.mockReset().mockResolvedValue({ answer: null, results: [] });
    mockIsTavilyConfigured.mockReset().mockReturnValue(false);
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

  it('accepts a 500-character message', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    mockChatComplete.mockResolvedValue('{}');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'x'.repeat(500) });

    expect(res.status).toBe(200);
  });

  it('rejects messages that exceed the web search query limit', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'x'.repeat(501) });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/500 characters or fewer/i);
    expect(mockChatComplete).not.toHaveBeenCalled();
    expect(mockSearchWeb).not.toHaveBeenCalled();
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

  it('searches the web for a live comedy query and returns its source links', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedEvents();
    const query = 'Riya Kapoor comedy shows in Mumbai at The Arena next Friday';
    mockChatComplete.mockResolvedValue(
      '{"city":"Mumbai","name":"Riya Kapoor","venue":"The Arena","category":"comedy"}',
    );
    mockSearchWeb.mockResolvedValue({
      answer: 'A few listings were found; verify dates and availability with the organizers.',
      results: [
        {
          title: 'Riya Kapoor live in Mumbai',
          url: 'https://tickets.example/events/riya-kapoor',
          domain: 'tickets.example',
          content: 'Live comedy show at The Arena.',
          publishedDate: '2026-12-10',
        },
      ],
    });

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: query });

    expect(res.status).toBe(200);
    expect(res.body.filters).toEqual({
      city: 'Mumbai',
      name: 'Riya Kapoor',
      venue: 'The Arena',
      category: 'comedy',
    });
    expect(mockSearchWeb).toHaveBeenCalledWith(query, 'basic');
    expect(res.body.webAnswer).toMatch(/verify dates/i);
    expect(res.body.webResults[0]).toMatchObject({
      title: 'Riya Kapoor live in Mumbai',
      url: 'https://tickets.example/events/riya-kapoor',
    });
  });

  it('uses advanced web search for conference deadlines and planning research', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    const query = 'Find conference submission deadlines and venues in Seattle for 300 people under $5000';
    mockChatComplete.mockResolvedValue('{"city":"Seattle","category":"conference","maxPrice":5000}');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: query });

    expect(res.status).toBe(200);
    expect(mockSearchWeb).toHaveBeenCalledWith(query, 'advanced');
  });

  it('continues with web research when the AI filter provider is unconfigured', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedEvents();
    mockIsTavilyConfigured.mockReturnValue(true);
    mockChatComplete.mockRejectedValue(new llmClient.AiNotConfiguredError('no key'));
    mockSearchWeb.mockResolvedValue({
      answer: 'Upcoming conferences in Seattle.',
      results: [],
    });

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'conferences in Seattle' });

    expect(res.status).toBe(200);
    expect(res.body.events).toHaveLength(3);
    expect(res.body.webAnswer).toMatch(/Seattle/);
    expect(res.body.interpretationError).toMatch(/unfiltered/i);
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

  it('supplements thin local results with AI-suggested ideas for a named city', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    await seedEvents(); // Mumbai has 2 local events - below the thin-results threshold
    mockChatComplete.mockResolvedValueOnce('{"city": "Mumbai"}');
    mockChatComplete.mockResolvedValueOnce(
      '[{"name": "Weekend jazz night", "venue": "a downtown live-music bar", "category": "concert"}]',
    );

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'what events are happening in Mumbai?' });

    expect(res.status).toBe(200);
    expect(mockChatComplete).toHaveBeenCalledTimes(2);
    expect(res.body.suggestedEvents).toHaveLength(1);
    expect(res.body.suggestedEvents[0].name).toBe('Weekend jazz night');
    expect(res.body.reply).toMatch(/not confirmed/i);
  });

  it('does not ask for suggestions when local results already meet the threshold', async () => {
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
    expect(mockChatComplete).toHaveBeenCalledTimes(1);
    expect(res.body.suggestedEvents).toEqual([]);
  });

  it('does not ask for suggestions when the query has no city', async () => {
    const { token } = await createUserAndToken(Role.USER, 'user');
    mockChatComplete.mockResolvedValue('{"category": "concert"}');

    const res = await request(app)
      .post('/api/ai/ask')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'any concerts anywhere?' });

    expect(res.status).toBe(200);
    expect(mockChatComplete).toHaveBeenCalledTimes(1);
  });
});
