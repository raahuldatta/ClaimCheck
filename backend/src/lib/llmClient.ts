const DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_MODEL = 'openai/gpt-oss-20b';
const REQUEST_TIMEOUT_MS = 8_000;

export interface ChatMessage {
  role: 'system' | 'user';
  content: string;
}

/** The provider isn't configured (no API key) - a setup problem, not a
    transient failure, so callers should surface this clearly rather than
    silently degrading. */
export class AiNotConfiguredError extends Error {}

/** The provider is configured but the request failed, timed out, or
    returned something unusable - a transient problem callers can
    reasonably degrade around. */
export class AiUpstreamError extends Error {}

interface ChatCompletionResponse {
  choices?: { message?: { content?: string } }[];
}

/** Talks to any OpenAI-compatible chat-completions endpoint. Defaults to
    Groq (free tier, serves open-weight models), but AI_BASE_URL/AI_MODEL
    can point this at a local Ollama server (also OpenAI-compatible) or
    another provider with no code change. */
export async function chatComplete(messages: ChatMessage[]): Promise<string> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    throw new AiNotConfiguredError('AI_API_KEY is not set');
  }

  const baseUrl = process.env.AI_BASE_URL ?? DEFAULT_BASE_URL;
  const model = process.env.AI_MODEL ?? DEFAULT_MODEL;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: 0,
        max_tokens: 300,
        response_format: { type: 'json_object' },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new AiUpstreamError(`AI provider responded with ${res.status}`);
    }

    const data = (await res.json()) as ChatCompletionResponse;
    const content = data.choices?.[0]?.message?.content;
    if (!content) {
      throw new AiUpstreamError('AI provider returned an empty response');
    }
    return content;
  } catch (err) {
    if (err instanceof AiUpstreamError || err instanceof AiNotConfiguredError) throw err;
    const message = err instanceof Error && err.name === 'AbortError' ? 'AI request timed out' : 'AI request failed';
    throw new AiUpstreamError(message);
  } finally {
    clearTimeout(timeout);
  }
}
