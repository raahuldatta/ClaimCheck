const TAVILY_SEARCH_URL = 'https://api.tavily.com/search';
const REQUEST_TIMEOUT_MS = 10_000;
const MAX_RESULTS = 8;
const MAX_CONTENT_LENGTH = 1_200;

export type TavilySearchDepth = 'basic' | 'advanced';

export interface WebSearchSource {
  title: string;
  url: string;
  domain: string;
  content: string;
  publishedDate: string | null;
}

export interface WebSearchResponse {
  answer: string | null;
  results: WebSearchSource[];
}

interface TavilyApiResponse {
  answer?: unknown;
  results?: unknown;
}

export class TavilyNotConfiguredError extends Error {}

export class TavilySearchError extends Error {}

function getApiKey(): string | undefined {
  return process.env.TAVILY_API_KEY || process.env.TAVILY_API;
}

export function isTavilyConfigured(): boolean {
  return Boolean(getApiKey());
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function safeHttpUrl(value: unknown): URL | undefined {
  if (typeof value !== 'string') return undefined;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : undefined;
  } catch {
    return undefined;
  }
}

function toWebSearchResponse(data: TavilyApiResponse): WebSearchResponse {
  const results: WebSearchSource[] = [];
  const seenUrls = new Set<string>();

  if (Array.isArray(data.results)) {
    for (const item of data.results) {
      if (!isRecord(item)) continue;
      const url = safeHttpUrl(item.url);
      if (!url || seenUrls.has(url.href)) continue;
      if (typeof item.title !== 'string' || typeof item.content !== 'string') continue;

      seenUrls.add(url.href);
      results.push({
        title: item.title.slice(0, 300),
        url: url.href,
        domain: url.hostname.replace(/^www\./, ''),
        content: item.content.slice(0, MAX_CONTENT_LENGTH),
        publishedDate: typeof item.published_date === 'string' ? item.published_date : null,
      });
      if (results.length === MAX_RESULTS) break;
    }
  }

  return {
    answer: typeof data.answer === 'string' ? data.answer.slice(0, 3_000) : null,
    results,
  };
}

export async function searchWeb(
  query: string,
  searchDepth: TavilySearchDepth = 'basic',
): Promise<WebSearchResponse> {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new TavilyNotConfiguredError('TAVILY_API_KEY is not set');
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const response = await fetch(TAVILY_SEARCH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query: query.slice(0, 500),
        search_depth: searchDepth,
        max_results: MAX_RESULTS,
        include_answer: 'advanced',
        include_published_date: true,
        safe_search: true,
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      throw new TavilySearchError(`Tavily Search responded with ${response.status}`);
    }

    const data = (await response.json()) as TavilyApiResponse;
    return toWebSearchResponse(data);
  } catch (err) {
    if (err instanceof TavilySearchError || err instanceof TavilyNotConfiguredError) throw err;
    const message = err instanceof Error && err.name === 'AbortError' ? 'Tavily Search timed out' : 'Tavily Search failed';
    throw new TavilySearchError(message);
  } finally {
    clearTimeout(timeout);
  }
}
