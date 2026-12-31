// The shared call to the model of the simulated owner (assistant-owner.ts) and the first-move classifier
// (assistant-scenario-move.ts), through OpenRouter or straight from Anthropic or OpenAI with their own APIs: builds the
// request of each, posts it with the key and a timeout, reads the answer as one shape or fails with the status, adds up what several
// answers spent, and asks once more when the model says nothing. Pure but for the fetch it is given, so Vitest proves it
// (assistant-openrouter.test.ts).

export type ChatProvider = 'openrouter' | 'anthropic' | 'openai';

/** A model to talk to: who serves it, its id there and the base of its API. */
export interface ChatModel {
  provider: ChatProvider;
  model: string;
  baseUrl: string;
}

export interface CallDeps {
  fetcher: (url: string, init: RequestInit) => Promise<Response>;
  key: string;
  /** How long the model may take to answer (2 minutes by default). */
  timeoutMs?: number;
}

export interface Completion {
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; cost?: number };
  error?: { message?: string };
}

export interface Spent {
  tokensIn: number;
  tokensOut: number;
  /** USD, as OpenRouter counts it; null when an answer did not say. */
  costUsd: number | null;
}

/** What the providers take, each its own fields: the instructions go in `messages` for OpenRouter and OpenAI and in
 *  `system` for Anthropic, whose current models refuse a sampling setting and take their least thinking as
 *  `output_config`. */
export interface ChatBody {
  model: string;
  max_tokens?: number;
  max_completion_tokens?: number;
  messages: { role: string; content: string }[];
  system?: string;
  temperature?: number;
  reasoning?: { effort: string };
  usage?: { include: boolean };
  output_config?: { effort: string };
}

export interface ModelRequest {
  provider: ChatProvider;
  url: string;
  body: ChatBody;
}

/** OpenAI's models since 2024 take their room as `max_completion_tokens` and refuse a sampling setting, as the SaaS's
 *  client of OpenAI knows them. */
const NEWER_OPENAI = /^(o1|o3|o4|gpt-5)/i;

function openaiBody(model: string, messages: ChatBody['messages']): ChatBody {
  return NEWER_OPENAI.test(model) ? { model, max_completion_tokens: 2000, messages } : { model, temperature: 0, max_tokens: 2000, messages };
}

/** The request that asks `model` to answer `user` under `system`, with the least randomness and thinking it allows. */
export function chatRequest(model: ChatModel, system: string, user: string): ModelRequest {
  if (model.provider === 'anthropic') {
    const body = { model: model.model, max_tokens: 2000, output_config: { effort: 'low' }, system, messages: [{ role: 'user', content: user }] };
    return { provider: 'anthropic', url: `${model.baseUrl}/messages`, body };
  }
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
  if (model.provider === 'openai') return { provider: 'openai', url: `${model.baseUrl}/chat/completions`, body: openaiBody(model.model, messages) };
  // The model reasons before it answers, and on this endpoint it cannot be turned off: the least of it, and room for the
  // answer after it (with 400 tokens, a long conversation left the answer empty).
  const body = { model: model.model, temperature: 0, reasoning: { effort: 'minimal' }, max_tokens: 2000, usage: { include: true }, messages };
  return { provider: 'openrouter', url: `${model.baseUrl}/chat/completions`, body };
}

const headersOf = (provider: ChatProvider, key: string): Record<string, string> =>
  provider === 'anthropic'
    ? { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' }
    : { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

interface AnthropicAnswer {
  content?: { type?: string; text?: string }[];
  usage?: { input_tokens?: number; output_tokens?: number };
}

/** Anthropic's answer as OpenRouter's: its text blocks joined (a thinking block is not the answer) and its tokens. */
function fromAnthropic(answer: AnthropicAnswer): Completion {
  const text = (answer.content ?? []).filter((block) => block.type === 'text').map((block) => block.text ?? '').join('');
  return { choices: [{ message: { content: text } }], usage: { prompt_tokens: answer.usage?.input_tokens ?? 0, completion_tokens: answer.usage?.output_tokens ?? 0 } };
}

/** Posts the request with the key and reads the answer; a refusal says the status and what the API said, never the key. */
export async function completion(deps: CallDeps, request: ModelRequest): Promise<Completion> {
  const response = await deps.fetcher(request.url, {
    method: 'POST',
    headers: headersOf(request.provider, deps.key),
    body: JSON.stringify(request.body),
    signal: AbortSignal.timeout(deps.timeoutMs ?? 120_000),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`the model answered ${response.status}: ${body.slice(0, 300)}`);
  return request.provider === 'anthropic' ? fromAnthropic(JSON.parse(body) as AnthropicAnswer) : (JSON.parse(body) as Completion);
}

/** Adds up what two spends cost; an unknown cost on either side stays unknown, never zero. */
export const sumSpent = (a: Spent, b: Spent): Spent => ({
  tokensIn: a.tokensIn + b.tokensIn,
  tokensOut: a.tokensOut + b.tokensOut,
  costUsd: a.costUsd === null || b.costUsd === null ? null : a.costUsd + b.costUsd,
});

/** Adds an answer's tokens and cost to what was spent; an answer with no cost makes the total unknown, never zero. */
export const added = (spent: Spent, answer: Completion): Spent =>
  sumSpent(spent, {
    tokensIn: answer.usage?.prompt_tokens ?? 0,
    tokensOut: answer.usage?.completion_tokens ?? 0,
    costUsd: typeof answer.usage?.cost === 'number' ? answer.usage.cost : null,
  });

/** Asks the model, once more if it says nothing; what both asks spent is counted. The parser reads the answer or
 *  refuses it, and a refusal is not asked again. */
export async function askWithRetry<T>(deps: CallDeps, request: ModelRequest, parse: (answer: Completion) => T): Promise<{ value: T; spent: Spent }> {
  let spent: Spent = { tokensIn: 0, tokensOut: 0, costUsd: 0 };
  for (let attempt = 0; attempt < 2; attempt++) {
    const answer = await completion(deps, request);
    spent = added(spent, answer);
    if (answer.error || answer.choices?.[0]?.message?.content?.trim()) return { value: parse(answer), spent };
  }
  throw new Error('the model said nothing, twice');
}
