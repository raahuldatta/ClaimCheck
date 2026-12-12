import { Event } from '@prisma/client';
import { chatComplete, AiNotConfiguredError } from '../lib/llmClient';
import { fetchExternalEvents, ExternalEvent } from '../lib/allEventsClient';
import { searchEvents, EventSearchFilters } from './eventService';
import { ServiceUnavailableError } from '../utils/errors';

/** Below this many local matches, a named-city query is worth spending an
    AllEvents credit on to supplement with real external listings - the
    trial key only has a small allowance, so this isn't called on every
    query, only when the local catalog genuinely has little to offer. */
const THIN_RESULTS_THRESHOLD = 3;

const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'movie'];

function systemPrompt(): string {
  return [
    "You turn a user's natural-language event search into a JSON filter object.",
    `Use exactly these field names, all optional - omit any you can't determine, and never invent other field names: "city" (string), "category" (must be exactly one of ${CATEGORIES.join(', ')} - singular, lowercase), "name" (string, partial event name), "dateFrom", "dateTo" (ISO 8601 date-time strings), "minPrice", "maxPrice" (numbers, not strings).`,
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
  if (typeof obj.category === 'string' && CATEGORIES.includes(obj.category.toLowerCase())) {
    filters.category = obj.category.toLowerCase();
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

function describeExternal(cityOrNull: string | undefined, externalEvents: ExternalEvent[]): string {
  if (externalEvents.length === 0) return '';
  const names = externalEvents.slice(0, 3).map((e) => e.name);
  const more = externalEvents.length > names.length ? ` and ${externalEvents.length - names.length} more` : '';
  return ` I also found ${externalEvents.length} real ${pluralize('event', externalEvents.length)} happening in ${
    cityOrNull ?? 'that area'
  } right now via AllEvents.in: ${names.join(', ')}${more}.`;
}

export interface AskResult {
  reply: string;
  filters: EventSearchFilters;
  events: Event[];
  externalEvents: ExternalEvent[];
}

export async function askAboutEvents(message: string): Promise<AskResult> {
  let filters: EventSearchFilters = {};
  let understood = true;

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
      throw new ServiceUnavailableError('Ask AI is not configured yet - set AI_API_KEY in backend/.env');
    }
    // Upstream hiccup (timeout, 5xx): degrade to an unfiltered search
    // rather than failing the request outright - still genuinely useful,
    // just less targeted.
    understood = false;
  }

  const events = await searchEvents(filters);

  let externalEvents: ExternalEvent[] = [];
  if (filters.city && events.length < THIN_RESULTS_THRESHOLD) {
    try {
      externalEvents = await fetchExternalEvents({ city: filters.city, category: filters.category });
    } catch {
      // Not configured, over quota, or the provider hiccuped - Ask AI
      // still works fine on local results alone.
    }
  }

  const baseReply = understood
    ? buildReply(filters, events)
    : `I had trouble understanding that precisely, so here's what's coming up. ${buildReply({}, events)}`;
  const reply = baseReply + describeExternal(filters.city, externalEvents);

  return { reply, filters, events, externalEvents };
}
