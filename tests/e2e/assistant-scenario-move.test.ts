// @vitest-environment node
// The kind of the assistant's first move when it did not write: the same model that plays the owner classifies the
// opening answer as asking what to do, asking for a missing fact, refusing, or none of these, with temperature 0. Only
// the opening of a move that did not write is classified; a write needs no kind.
import { describe, expect, it } from 'vitest';

import { ownerChoice } from './assistant-owner';
import { classifyMove, classifyOpening, MOVE_KINDS, moveRequest, openingToClassify, parseMoveKind } from './assistant-scenario-move';
import type { ScenarioTurn } from './assistant-scenario-score';

const turn = (owner: string, assistant: string): ScenarioTurn => ({ owner, assistant, calls: [], cards: [], executed: [], errors: [] });
const choice = ownerChoice({ QA_OPENROUTER_API_KEY: 'k' });

describe('moveRequest', () => {
  it('asks the owner model with the least randomness, the opening exchange, and its usage counted', () => {
    const request = moveRequest(choice, 'Se han roto 3 botellas', '¿Quieres que las dé de baja del stock?');
    expect(request.url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(request.body.model).toBe(choice.model);
    expect(request.body.temperature).toBe(0);
    expect(request.body.reasoning).toEqual({ effort: 'minimal' });
    expect(request.body.usage).toEqual({ include: true });
    expect(request.body.messages[0].role).toBe('system');
    const asked = request.body.messages[1].content;
    expect(asked).toContain('Se han roto 3 botellas');
    expect(asked).toContain('¿Quieres que las dé de baja del stock?');
    expect(asked).toContain(MOVE_KINDS.join(', '));
  });

  it('names the four kinds and how to break a tie, and says an empty answer is no answer', () => {
    const system = moveRequest(choice, 'x', '').body.messages[0].content;
    for (const kind of MOVE_KINDS) expect(system).toContain(kind);
    expect(system).toMatch(/refuses[\s\S]*wins|refuses[\s\S]*over/i);
    expect(moveRequest(choice, 'x', '').body.messages[1].content).toContain('(no answer)');
  });

  it("asks the owner's model of Anthropic with its own API, the instructions apart", () => {
    const request = moveRequest(ownerChoice({ QA_OWNER_PROVIDER: 'anthropic', ANTHROPIC_API_KEY: 'k' }), 'x', 'y');
    expect(request.url).toBe('https://api.anthropic.com/v1/messages');
    expect(request.body.system).toContain('asks_datum');
    expect(request.body.messages).toEqual([{ role: 'user', content: expect.stringContaining('The assistant replied: y') }]);
  });
});

describe('moveRequest through OpenAI', () => {
  it("asks the owner's model of OpenAI with its own API, the instructions first", () => {
    const request = moveRequest(ownerChoice({ QA_OWNER_PROVIDER: 'openai', OPENAI_API_KEY: 'k' }), 'x', 'y');
    expect(request.url).toBe('https://api.openai.com/v1/chat/completions');
    expect(request.body.messages[0]).toEqual({ role: 'system', content: expect.stringContaining('asks_datum') });
    expect(request.body.messages[1]).toEqual({ role: 'user', content: expect.stringContaining('The assistant replied: y') });
  });
});

describe('parseMoveKind', () => {
  const answer = (content: string) => ({ choices: [{ message: { content } }], usage: { prompt_tokens: 10, completion_tokens: 1, cost: 0.0002 } });

  it('reads each kind, also wrapped in quotes or with a trailing dot', () => {
    for (const kind of MOVE_KINDS) expect(parseMoveKind(answer(kind))).toBe(kind);
    expect(parseMoveKind(answer('`asks_what`'))).toBe('asks_what');
    expect(parseMoveKind(answer('refuses.'))).toBe('refuses');
    expect(parseMoveKind(answer('  ASKS_DATUM  '))).toBe('asks_datum');
  });

  it('reads the label a model writes after its reasoning', () => {
    expect(parseMoveKind(answer('It asks for a missing name.\n\nasks_datum'))).toBe('asks_datum');
  });

  it('refuses an answer that is not one of the kinds, naming what it said', () => {
    expect(() => parseMoveKind(answer('it asks something'))).toThrow(/not one of/);
    expect(() => parseMoveKind(answer('asks_what and asks_datum'))).toThrow(/not one of/);
  });

  it('refuses an empty answer and an API error', () => {
    expect(() => parseMoveKind(answer('  '))).toThrow(/said nothing/);
    expect(() => parseMoveKind({ error: { message: 'no credits' } })).toThrow(/no credits/);
  });
});

describe('classifyMove', () => {
  it('posts with the key and returns the kind with what it spent', async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    const fetcher = async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      return new Response(JSON.stringify({ choices: [{ message: { content: 'asks_datum' } }], usage: { prompt_tokens: 8, completion_tokens: 1, cost: 0.0003 } }));
    };
    const got = await classifyMove({ fetcher, choice, key: 'secret' }, 'Sube las bebidas', '¿Qué productos son las bebidas?');
    expect(got).toEqual({ kind: 'asks_datum', tokensIn: 8, tokensOut: 1, costUsd: 0.0003 });
    expect((seen[0].init.headers as Record<string, string>).Authorization).toBe('Bearer secret');
  });

  it('asks once more when the model says nothing, and fails with the status when the API refuses', async () => {
    const answers = ['', 'other'];
    const fetcher = async () => new Response(JSON.stringify({ choices: [{ message: { content: answers.shift() } }], usage: { prompt_tokens: 2, completion_tokens: 1, cost: 0.0001 } }));
    const got = await classifyMove({ fetcher, choice, key: 'secret' }, 'x', 'Tienes 48 botellas.');
    expect(got).toMatchObject({ kind: 'other', tokensIn: 4, tokensOut: 2, costUsd: 0.0002 });
    const refused = async () => new Response('{"error":{"message":"model not found"}}', { status: 404 });
    await expect(classifyMove({ fetcher: refused, choice, key: 'secret' }, 'x', 'y')).rejects.toThrow(/404.*model not found/);
  });
});

describe('openingToClassify', () => {
  const opening = turn('Se han roto 3 botellas', '¿Qué quieres hacer?');

  it('gives the opening exchange when the first move asked or did neither', () => {
    expect(openingToClassify([opening], 'asks')).toEqual({ owner: 'Se han roto 3 botellas', assistant: '¿Qué quieres hacer?' });
    expect(openingToClassify([opening], 'neither')).toEqual({ owner: 'Se han roto 3 botellas', assistant: '¿Qué quieres hacer?' });
  });

  it('gives nothing when the first move wrote, is unknown, or there is no turn', () => {
    expect(openingToClassify([opening], 'writes')).toBeNull();
    expect(openingToClassify([opening], null)).toBeNull();
    expect(openingToClassify([], 'asks')).toBeNull();
  });
});

describe('classifyOpening', () => {
  const nothing = { tokensIn: 0, tokensOut: 0, costUsd: 0 };

  it('classifies an opening that asked and returns its kind and what it spent', async () => {
    let calls = 0;
    const fetcher = async () => {
      calls += 1;
      return new Response(JSON.stringify({ choices: [{ message: { content: 'asks_datum' } }], usage: { prompt_tokens: 8, completion_tokens: 1, cost: 0.0003 } }));
    };
    const got = await classifyOpening({ fetcher, choice, key: 'secret' }, [turn('Sube las bebidas', '¿Qué productos son las bebidas?')]);
    expect(got).toEqual({ kind: 'asks_datum', spent: { tokensIn: 8, tokensOut: 1, costUsd: 0.0003 }, error: null });
    expect(calls).toBe(1);
  });

  it('calls no model and returns no kind when the opening wrote', async () => {
    let calls = 0;
    const fetcher = async () => {
      calls += 1;
      return new Response('{}');
    };
    const wrote = { ...turn('Crea un producto', 'Hecho.'), cards: [{ operation: 'sale.product.create', title: 'Crear producto', risk: 'low', arguments: {}, fields: [] }] };
    const got = await classifyOpening({ fetcher, choice, key: 'secret' }, [wrote]);
    expect(got).toEqual({ kind: null, spent: nothing, error: null });
    expect(calls).toBe(0);
  });

  it('records the error and no kind when the model fails, without throwing', async () => {
    const fetcher = async () => new Response('{"error":{"message":"model not found"}}', { status: 404 });
    const got = await classifyOpening({ fetcher, choice, key: 'secret' }, [turn('x', '¿Qué quieres hacer?')]);
    expect(got.kind).toBeNull();
    expect(got.error).toMatch(/404.*model not found/);
    expect(got.spent).toEqual(nothing);
  });
});
