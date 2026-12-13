import { searchWeb, TavilyNotConfiguredError } from '../../src/lib/tavilyClient';

const originalFetch = global.fetch;
const originalApiKey = process.env.TAVILY_API_KEY;
const originalLegacyApiKey = process.env.TAVILY_API;

describe('Tavily Search client', () => {
  beforeEach(() => {
    process.env.TAVILY_API_KEY = 'test-tavily-key';
    delete process.env.TAVILY_API;
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        answer: 'Research summary.',
        results: [
          {
            title: 'Conference guide',
            url: 'https://www.example.com/conference',
            content: 'Venue options and submission dates.',
            published_date: '2026-12-10',
          },
          {
            title: 'Unsafe URL',
            url: 'javascript:alert(1)',
            content: 'Not a valid external source.',
          },
          {
            title: 'Duplicate URL',
            url: 'https://www.example.com/conference',
            content: 'Duplicate result.',
          },
        ],
      }),
    } as Response);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.TAVILY_API_KEY;
    else process.env.TAVILY_API_KEY = originalApiKey;
    if (originalLegacyApiKey === undefined) delete process.env.TAVILY_API;
    else process.env.TAVILY_API = originalLegacyApiKey;
  });

  it('returns source-linked results and filters unsafe or duplicate URLs', async () => {
    const result = await searchWeb('conference venues in Seattle', 'advanced');

    expect(result.answer).toBe('Research summary.');
    expect(result.results).toEqual([
      {
        title: 'Conference guide',
        url: 'https://www.example.com/conference',
        domain: 'example.com',
        content: 'Venue options and submission dates.',
        publishedDate: '2026-12-10',
      },
    ]);

    const [, options] = jest.mocked(global.fetch).mock.calls[0];
    expect(JSON.parse(String(options?.body))).toMatchObject({
      api_key: 'test-tavily-key',
      query: 'conference venues in Seattle',
      search_depth: 'advanced',
      include_answer: 'advanced',
      max_results: 8,
    });
  });

  it('accepts the existing TAVILY_API environment variable as a fallback', async () => {
    delete process.env.TAVILY_API_KEY;
    process.env.TAVILY_API = 'legacy-tavily-key';

    await searchWeb('conference venues in Seattle');

    const [, options] = jest.mocked(global.fetch).mock.calls[0];
    expect(JSON.parse(String(options?.body)).api_key).toBe('legacy-tavily-key');
  });

  it('fails explicitly when the API key is missing', async () => {
    delete process.env.TAVILY_API_KEY;
    delete process.env.TAVILY_API;

    await expect(searchWeb('concerts in Mumbai')).rejects.toBeInstanceOf(TavilyNotConfiguredError);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});
