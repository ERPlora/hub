// @vitest-environment node
// The shared call to a model through OpenRouter: posts with the key and a timeout, reads the answer or fails with the
// status, adds up what several answers spent (an unknown cost stays unknown), and asks once more when the model says
// nothing. The simulated owner and the first-move classifier both go through it.
import { describe, expect, it } from 'vitest';

import { added, askWithRetry, completion, type Completion, sumSpent } from './assistant-openrouter';
import { neverAnswers } from './assistant-openrouter-helpers';

const request = { provider: 'openrouter' as const, url: 'https://openrouter.ai/api/v1/chat/completions', body: { model: 'm', max_tokens: 10, messages: [] } };
const answer = (content: string, usage: Record<string, number> = { prompt_tokens: 5, completion_tokens: 2, cost: 0.001 }): Completion => ({ choices: [{ message: { content } }], usage });

describe('completion', () => {
  it('posts the request with the key and reads the answer', async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    const fetcher = async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      return new Response(JSON.stringify(answer('ok')));
    };
    const got = await completion({ fetcher, key: 'secret' }, request);
    expect(got.choices?.[0]?.message?.content).toBe('ok');
    expect(seen[0].url).toBe(request.url);
    expect((seen[0].init.headers as Record<string, string>).Authorization).toBe('Bearer secret');
    expect(JSON.parse(seen[0].init.body as string)).toEqual(request.body);
  });

  it('fails with the status and what the API said, never with the key', async () => {
    const fetcher = async () => new Response('{"error":{"message":"model not found"}}', { status: 404 });
    const error = await completion({ fetcher, key: 'secret' }, request).then(() => null, (e: Error) => e);
    expect(error?.message).toMatch(/404.*model not found/);
    expect(error?.message).not.toContain('secret');
  });

  it("posts to Anthropic with its key header and version, and reads its answer as any other's", async () => {
    const seen: RequestInit[] = [];
    const fetcher = async (_url: string, init: RequestInit) => {
      seen.push(init);
      const content = [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'En ' }, { type: 'text', text: 'Postres' }];
      return new Response(JSON.stringify({ type: 'message', content, usage: { input_tokens: 120, output_tokens: 9 } }));
    };
    const anthropic = { provider: 'anthropic' as const, url: 'https://api.anthropic.com/v1/messages', body: { model: 'claude-haiku-5-5', max_tokens: 10, messages: [] } };
    const got = await completion({ fetcher, key: 'secret' }, anthropic);
    expect(got).toEqual({ choices: [{ message: { content: 'En Postres' } }], usage: { prompt_tokens: 120, completion_tokens: 9 } });
    const headers = seen[0].headers as Record<string, string>;
    expect(headers['x-api-key']).toBe('secret');
    expect(headers['anthropic-version']).toBe('2023-06-01');
    expect(headers.Authorization).toBeUndefined();
  });

  it("posts to OpenAI with its key as a bearer and reads its answer, which carries no cost", async () => {
    const seen: RequestInit[] = [];
    const fetcher = async (_url: string, init: RequestInit) => {
      seen.push(init);
      return new Response(JSON.stringify({ object: 'chat.completion', choices: [{ message: { role: 'assistant', content: 'Vale' } }], usage: { prompt_tokens: 80, completion_tokens: 3 } }));
    };
    const openai = { provider: 'openai' as const, url: 'https://api.openai.com/v1/chat/completions', body: { model: 'gpt-5.4-mini', max_completion_tokens: 10, messages: [] } };
    const got = await completion({ fetcher, key: 'secret' }, openai);
    expect(got.choices?.[0]?.message?.content).toBe('Vale');
    expect(added({ tokensIn: 0, tokensOut: 0, costUsd: 0 }, got)).toEqual({ tokensIn: 80, tokensOut: 3, costUsd: null });
    expect((seen[0].headers as Record<string, string>).Authorization).toBe('Bearer secret');
  });

  it('gives up on a model that does not answer, so a call never waits for ever', async () => {
    const { fetcher, aborted } = neverAnswers();
    const asked = completion({ fetcher, key: 'secret', timeoutMs: 20 }, request);
    await expect(asked).rejects.toThrow(/timed out|aborted/i);
    expect(aborted()).toBe(true);
  });
});

describe('added', () => {
  it('adds up the tokens and the cost of several answers', () => {
    expect(added({ tokensIn: 5, tokensOut: 2, costUsd: 0.001 }, answer('x', { prompt_tokens: 3, completion_tokens: 1, cost: 0.002 }))).toEqual({ tokensIn: 8, tokensOut: 3, costUsd: 0.003 });
  });

  it('keeps an unknown cost unknown, never zero, and adds no tokens when an answer reports no usage', () => {
    expect(added({ tokensIn: 0, tokensOut: 0, costUsd: 0 }, answer('x', { prompt_tokens: 1 })).costUsd).toBeNull();
    expect(added({ tokensIn: 1, tokensOut: 1, costUsd: null }, answer('x', { cost: 0.5 })).costUsd).toBeNull();
    expect(added({ tokensIn: 1, tokensOut: 1, costUsd: 0.1 }, {})).toEqual({ tokensIn: 1, tokensOut: 1, costUsd: null });
  });
});

describe('sumSpent', () => {
  it('adds up the tokens and the cost of two spends', () => {
    expect(sumSpent({ tokensIn: 5, tokensOut: 2, costUsd: 0.001 }, { tokensIn: 3, tokensOut: 1, costUsd: 0.002 })).toEqual({ tokensIn: 8, tokensOut: 3, costUsd: 0.003 });
  });

  it('keeps an unknown cost unknown, never zero, on either side', () => {
    expect(sumSpent({ tokensIn: 1, tokensOut: 1, costUsd: null }, { tokensIn: 1, tokensOut: 1, costUsd: 0.5 }).costUsd).toBeNull();
    expect(sumSpent({ tokensIn: 1, tokensOut: 1, costUsd: 0.5 }, { tokensIn: 1, tokensOut: 1, costUsd: null }).costUsd).toBeNull();
  });
});

describe('askWithRetry', () => {
  const deps = (fetcher: (url: string, init: RequestInit) => Promise<Response>) => ({ fetcher, key: 'secret' });
  const parse = (got: Completion) => (got.choices?.[0]?.message?.content ?? '').trim();

  it('parses the first answer and counts what it spent', async () => {
    const got = await askWithRetry(deps(async () => new Response(JSON.stringify(answer('asks_what')))), request, parse);
    expect(got).toEqual({ value: 'asks_what', spent: { tokensIn: 5, tokensOut: 2, costUsd: 0.001 } });
  });

  it('asks once more when the model says nothing, and counts both asks', async () => {
    const answers = ['', 'refuses'];
    const fetcher = async () => new Response(JSON.stringify(answer(answers.shift() ?? '')));
    const got = await askWithRetry(deps(fetcher), request, parse);
    expect(got).toEqual({ value: 'refuses', spent: { tokensIn: 10, tokensOut: 4, costUsd: 0.002 } });
  });

  it('fails when the model says nothing twice', async () => {
    const silent = async () => new Response(JSON.stringify(answer('  ')));
    await expect(askWithRetry(deps(silent), request, parse)).rejects.toThrow(/said nothing, twice/);
  });

  it('lets the parser refuse an answer it cannot read, without asking again', async () => {
    let calls = 0;
    const fetcher = async () => {
      calls += 1;
      return new Response(JSON.stringify(answer('nonsense')));
    };
    const strict = (got: Completion) => {
      const text = parse(got);
      if (text !== 'asks_what') throw new Error(`not a label: ${text}`);
      return text;
    };
    await expect(askWithRetry(deps(fetcher), request, strict)).rejects.toThrow(/not a label/);
    expect(calls).toBe(1);
  });

  it('does not ask again when a 200 answer carries an API error', async () => {
    let calls = 0;
    const fetcher = async () => {
      calls += 1;
      return new Response(JSON.stringify({ error: { message: 'no credits' } }));
    };
    const strict = (got: Completion) => {
      if (got.error) throw new Error(`the model failed: ${got.error.message}`);
      return parse(got);
    };
    await expect(askWithRetry(deps(fetcher), request, strict)).rejects.toThrow(/no credits/);
    expect(calls).toBe(1);
  });
});
