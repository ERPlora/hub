// The shared call to a model through OpenRouter, used by the simulated owner (assistant-owner.ts) and the first-move
// classifier (assistant-scenario-move.ts): posts with the key and a timeout, reads the answer or fails with the status,
// adds up what several answers spent, and asks once more when the model says nothing. Pure but for the fetch it is
// given, so Vitest proves it (assistant-openrouter.test.ts).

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

export interface ModelRequest {
  url: string;
  body: unknown;
}

/** Posts the request with the key and reads the answer; a refusal says the status and what the API said, never the key. */
export async function completion(deps: CallDeps, request: ModelRequest): Promise<Completion> {
  const response = await deps.fetcher(request.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${deps.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(request.body),
    signal: AbortSignal.timeout(deps.timeoutMs ?? 120_000),
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`the model answered ${response.status}: ${body.slice(0, 300)}`);
  return JSON.parse(body) as Completion;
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
