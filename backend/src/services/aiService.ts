import { Event } from '@prisma/client';
import { chatComplete, AiNotConfiguredError } from '../lib/llmClient';
import {
  isTavilyConfigured,
  searchWeb,
  TavilyNotConfiguredError,
  type TavilySearchDepth,
  type WebSearchSource,
} from '../lib/tavilyClient';
import { searchEvents, EventSearchFilters } from './eventService';
import { ServiceUnavailableError } from '../utils/errors';

/** Below this many local matches, a named-city query is worth a second
    model call to suggest the kind of thing that city is known for -
    not spent on every query, only when the local catalog genuinely has
    little to offer. */
const THIN_RESULTS_THRESHOLD = 3;

const CATEGORIES = ['concert', 'comedy', 'conference', 'sports', 'theatre', 'movie'];

function systemPrompt(): string {
  return [
    "You turn a user's natural-language event or event-planning search into a JSON filter object for the app's local listings.",
    `Use exactly these field names, all optional - omit any you can't determine, and never invent other field names: "city" (string), "venue" (string), "category" (must be exactly one of ${CATEGORIES.join(', ')} - singular, lowercase; normalize "theater" to "theatre"), "name" (string; use for an event, artist, performer, team, or conference name), "dateFrom", "dateTo" (ISO 8601 date or date-time strings), "minPrice", "maxPrice" (numbers, not strings).`,
    'For example, "Riya Kapoor comedy shows in Mumbai at The Arena next Friday" should extract the performer into name, Mumbai into city, The Arena into venue, comedy into category, and the requested date.',
    `Today's date is ${new Date().toISOString()}.`,
    'Example - input "concerts in Mumbai under 2000 next month" -> output {"city": "Mumbai", "category": "concert", "maxPrice": 2000}.',
    'Respond with ONLY the JSON object - no prose, no markdown code fences, no explanation.',
  ].join(' ');
}

/** The model is asked for bare JSON but sometimes wraps it in prose or a
    markdown fence anyway - this is the one place that's tolerated, since
    everything it produces is re-validated field by field below rather
    than trusted outright. */
function extractJsonObject(raw: string): Record<string, unknown> | undefined {
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return undefined;
  try {
    const parsed = JSON.parse(match[0]);
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** Same tolerance as extractJsonObject, but for the array the suggestion
    prompt below asks for. */
function extractJsonArray(raw: string): unknown[] | undefined {
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return undefined;
  try {
    const parsed = JSON.parse(match[0]);
    return Array.isArray(parsed) ? parsed : undefined;
  } catch {
    return undefined;
  }
}

/** A plausible event idea for a city, from the model's general knowledge -
    NOT a real, confirmed, or bookable listing. There is no live external
    data source behind this; it exists purely so a named-city query that
    the local catalog can't answer still gets a useful, honestly-labelled
    reply instead of a flat "nothing found". */
export interface SuggestedEvent {
  name: string;
  venue: string;
  category: string | null;
}

function suggestionSystemPrompt(): string {
  return [
    "You suggest the KIND of event someone might look for in a city, for a ticket-booking app's chat assistant that has no live listings or internet access - general knowledge only, nothing confirmed as actually scheduled.",
    'Return a JSON array of up to 3 objects, each with exactly these fields: "name" (a short, generic event idea, e.g. "Weekend jazz night" or "Local marathon" - never a specific brand name, venue chain, or a claim that a named act is performing), "venue" (a generic venue type, e.g. "a downtown live-music bar", never a specific named business), "category" (one of concert, conference, sports, theatre, movie, or null if none fits).',
    'If you have no reasonable, honest suggestion for this city, return [].',
    'Respond with ONLY the JSON array - no prose, no markdown code fences, no explanation.',
  ].join(' ');
}

function toSuggestedEvents(raw: string): SuggestedEvent[] {
  const arr = extractJsonArray(raw);
  if (!arr) return [];
  const suggestions: SuggestedEvent[] = [];
  for (const item of arr) {
    if (typeof item !== 'object' || item === null) continue;
    const obj = item as Record<string, unknown>;
    if (typeof obj.name !== 'string' || !obj.name.trim()) continue;
    if (typeof obj.venue !== 'string' || !obj.venue.trim()) continue;
    const category =
      typeof obj.category === 'string' && CATEGORIES.includes(obj.category.toLowerCase())
        ? obj.category.toLowerCase()
        : null;
    suggestions.push({ name: obj.name.trim(), venue: obj.venue.trim(), category });
    if (suggestions.length === 3) break;
  }
  return suggestions;
}

/** Asks the model for plausible event ideas for a city - see SuggestedEvent
    for why these are suggestions, not listings. Swallows any failure to []
    (but logs it) since this is a nice-to-have on top of the local search,
    never something the request should fail over. */
async function suggestEventsForCity(city: string, category: string | undefined): Promise<SuggestedEvent[]> {
  try {
    const raw = await chatComplete([
      { role: 'system', content: suggestionSystemPrompt() },
      { role: 'user', content: category ? `${category} events in ${city}` : `events in ${city}` },
    ]);
    return toSuggestedEvents(raw);
  } catch (err) {
    if (err instanceof AiNotConfiguredError) return [];
    console.error('[askAboutEvents] suggestEventsForCity failed, continuing with local results only:', err);
    return [];
  }
}

/** Whitelists and type-checks each field independently - the model's
    output is untrusted input, not a filter object, until it passes this.
    Returns undefined (distinct from an empty-but-valid filter set) when
    the reply contained no parseable JSON at all. */
function toSearchFilters(raw: string): EventSearchFilters | undefined {
  const obj = extractJsonObject(raw);
  if (!obj) return undefined;

  const filters: EventSearchFilters = {};
  if (typeof obj.city === 'string' && obj.city.trim()) filters.city = obj.city.trim();
  if (typeof obj.name === 'string' && obj.name.trim()) filters.name = obj.name.trim();
  if (typeof obj.venue === 'string' && obj.venue.trim()) filters.venue = obj.venue.trim();
  if (typeof obj.category === 'string') {
    const category = obj.category.toLowerCase() === 'theater' ? 'theatre' : obj.category.toLowerCase();
    if (CATEGORIES.includes(category)) filters.category = category;
  }
  if (typeof obj.dateFrom === 'string' && !Number.isNaN(new Date(obj.dateFrom).getTime())) {
    filters.dateFrom = obj.dateFrom;
  }
  if (typeof obj.dateTo === 'string' && !Number.isNaN(new Date(obj.dateTo).getTime())) {
    filters.dateTo = obj.dateTo;
  }
  if (typeof obj.minPrice === 'number' && !Number.isNaN(obj.minPrice)) filters.minPrice = String(obj.minPrice);
  if (typeof obj.maxPrice === 'number' && !Number.isNaN(obj.maxPrice)) filters.maxPrice = String(obj.maxPrice);
  return filters;
}

/** The non-count-dependent qualifiers (location/price/date) - "events" and
    its pluralization are handled separately in buildReply, since whether
    that's singular depends on the result count, not the filters alone. */
function describeQualifiers(filters: EventSearchFilters): string[] {
  const parts: string[] = [];
  if (filters.city) parts.push(`in ${filters.city}`);
  if (filters.name) parts.push(`matching "${filters.name}"`);
  if (filters.minPrice || filters.maxPrice) {
    if (filters.minPrice && filters.maxPrice) parts.push(`between ₹${filters.minPrice} and ₹${filters.maxPrice}`);
    else if (filters.maxPrice) parts.push(`under ₹${filters.maxPrice}`);
    else parts.push(`over ₹${filters.minPrice}`);
  }
  if (filters.dateFrom || filters.dateTo) parts.push('in that date range');
  return parts;
}

function pluralize(word: string, count: number): string {
  return count === 1 ? word : `${word}s`;
}

function buildReply(filters: EventSearchFilters, events: Event[]): string {
  const count = events.length;
  const noun = filters.category
    ? `${filters.category} ${pluralize('event', count)}`
    : pluralize('upcoming event', count);
  const scope = [noun, ...describeQualifiers(filters)].join(' ');

  if (count === 0) {
    return `I couldn't find any ${scope}. Try a different city, category, or date range.`;
  }
  const names = events.slice(0, 3).map((e) => e.name);
  const more = count > names.length ? ` and ${count - names.length} more` : '';
  return `Found ${count} ${scope}: ${names.join(', ')}${more}.`;
}

function describeSuggestions(cityOrNull: string | undefined, suggestions: SuggestedEvent[]): string {
  if (suggestions.length === 0) return '';
  const names = suggestions.map((s) => `${s.name} (${s.venue})`);
  return ` I don't have confirmed listings for ${
    cityOrNull ?? 'that area'
  }, but you could typically find things like: ${names.join('; ')}. Not confirmed or bookable - just ideas.`;
}

export interface AskResult {
  reply: string;
  filters: EventSearchFilters;
  events: Event[];
  suggestedEvents: SuggestedEvent[];
  webAnswer: string | null;
  webResults: WebSearchSource[];
  webSearchError?: string;
  interpretationError?: string;
}

const AI_CACHE_TTL_MS = 60_000;
const aiCache = new Map<string, { expiresAt: number; result: AskResult }>();

function getSearchDepth(message: string): TavilySearchDepth {
  return /\b(conference|submission|deadline|call for papers|cfp|venue|capacity|budget|event planning|deep research)\b/i.test(
    message,
  )
    ? 'advanced'
    : 'basic';
}

export async function askAboutEvents(message: string): Promise<AskResult> {
  const cacheKey = message.trim().toLowerCase();
  if (process.env.NODE_ENV !== 'test') {
    const cached = aiCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.result;
    if (cached) aiCache.delete(cacheKey);
    if (aiCache.size >= 100) {
      const oldestKey = aiCache.keys().next().value as string | undefined;
      if (oldestKey) aiCache.delete(oldestKey);
    }
  }

  let filters: EventSearchFilters = {};
  let understood = true;
  let interpretationError: string | undefined;

  try {
    const raw = await chatComplete([
      { role: 'system', content: systemPrompt() },
      { role: 'user', content: message },
    ]);
    const parsed = toSearchFilters(raw);
    if (parsed === undefined) {
      understood = false;
    } else {
      filters = parsed;
    }
  } catch (err) {
    if (err instanceof AiNotConfiguredError) {
      if (!isTavilyConfigured()) {
        throw new ServiceUnavailableError(
          'Ask AI is not configured yet - set AI_API_KEY or TAVILY_API_KEY in backend/.env',
        );
      }
      understood = false;
      interpretationError = 'AI filter extraction is not configured; local results are unfiltered.';
    }
    if (!(err instanceof AiNotConfiguredError)) {
      // An upstream LLM outage should not block web results. Keep the
      // unfiltered local catalog visible and make the reduced behavior explicit.
      console.error('[askAboutEvents] chatComplete failed, degrading to unfiltered local search:', err);
      understood = false;
      interpretationError = 'AI filter extraction is temporarily unavailable; local results are unfiltered.';
    }
  }

  const events = await searchEvents(filters);

  let webAnswer: string | null = null;
  let webResults: WebSearchSource[] = [];
  let webSearchError: string | undefined;
  try {
    const webSearch = await searchWeb(message, getSearchDepth(message));
    webAnswer = webSearch.answer;
    webResults = webSearch.results;
  } catch (err) {
    if (err instanceof TavilyNotConfiguredError) {
      webSearchError = 'Web research is not configured; set TAVILY_API_KEY on the backend.';
    } else {
      console.error('[askAboutEvents] web search failed:', err);
      webSearchError = 'Web research is temporarily unavailable. Showing ClaimCheck listings only.';
    }
  }

  let suggestedEvents: SuggestedEvent[] = [];
  if (!webResults.length && filters.city && events.length < THIN_RESULTS_THRESHOLD) {
    suggestedEvents = await suggestEventsForCity(filters.city, filters.category);
  }

  const baseReply = understood
    ? buildReply(filters, events)
    : `I had trouble understanding that precisely, so here's what's coming up. ${buildReply({}, events)}`;
  const reply = baseReply + describeSuggestions(filters.city, suggestedEvents);

  const result = {
    reply,
    filters,
    events,
    suggestedEvents,
    webAnswer,
    webResults,
    ...(webSearchError && { webSearchError }),
    ...(interpretationError && { interpretationError }),
  };
  if (process.env.NODE_ENV !== 'test') {
    aiCache.set(cacheKey, { expiresAt: Date.now() + AI_CACHE_TTL_MS, result });
  }
  return result;
}
