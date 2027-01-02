// @vitest-environment node
// The assistant's e2e provider (assistant-provider.ts): it answers as OpenAI streams — text in pieces, a tool call in
// fragments with `finish_reason: tool_calls`, then the usage —, by the marker of the question, and tells the outcome
// of a tool once its result comes back; all of it in the language the Hub's system message asks for (hub#1025).
import { request } from 'node:http';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  answerTo,
  CLAIM_ANSWER,
  DONE,
  FORMAT_ANSWER,
  GREETING,
  LANGUAGES,
  languageOf,
  LINK_ANSWER,
  NOT_DONE,
  type Provider,
  READS_MISSING,
  READS_SAID,
  SLOW_ANSWER,
  startProvider,
} from './assistant-provider';

type Piece = { index?: number; id?: string; function: { name?: string; arguments?: string } };
type Frame = { choices: { delta: { content?: string; tool_calls?: Piece[] }; finish_reason: string | null }[] };

const textOf = (frames: unknown[]) =>
  (frames as Frame[]).flatMap((frame) => frame.choices.map((choice) => choice.delta.content ?? '')).join('');
const finish = (frames: unknown[]) => (frames as Frame[]).flatMap((frame) => frame.choices.map((c) => c.finish_reason)).filter(Boolean);
const toolOf = (frames: unknown[]) => {
  const pieces = (frames as Frame[]).flatMap((frame) => frame.choices.flatMap((c) => c.delta.tool_calls ?? []));
  return { name: pieces.map((p) => p.function.name ?? '').join(''), arguments: pieces.map((p) => p.function.arguments ?? '').join('') };
};
/** Each tool asked for in one answer, by its index: its id, its name and its arguments, put together from its fragments. */
const callsOf = (frames: unknown[]) => {
  const calls: { id: string; name: string; arguments: string }[] = [];
  for (const piece of (frames as Frame[]).flatMap((frame) => frame.choices.flatMap((c) => c.delta.tool_calls ?? []))) {
    const call = (calls[piece.index ?? 0] ??= { id: '', name: '', arguments: '' });
    call.id += piece.id ?? '';
    call.name += piece.function.name ?? '';
    call.arguments += piece.function.arguments ?? '';
  }
  return calls;
};
const user = (content: string) => ({ role: 'user', content });

/** The Hub's system message of a turn whose person reads `name` (base/assistant/prompt.py `instructions`: «Answer in <the
 *  name of their language>, …»), as erplora.com's gateway forwards it, its own rules after it. */
const system = (name: string) => ({
  role: 'system',
  content: `You are the assistant of the business «E2E» in ERPlora, its point of sale and management app.\nAnswer in ${name}, short and plain, as a colleague who knows the app.\n\n- Only help with this business and with using ERPlora.`,
});
const IN = { en: system('English'), es: system('Spanish') } as const;
const requested = (name: string) => ({ role: 'assistant', content: '', tool_calls: [{ function: { name } }] });
const NOT_CONFIRMED = { role: 'tool', content: '{"error": {"code": "base.assistant_not_confirmed", "message": "Not confirmed."}}' };

describe('answerTo', () => {
  it('a question without a marker: the greeting, streamed in pieces, ending in «stop»', () => {
    const answer = answerTo([user('hola')]);
    expect(textOf(answer.frames)).toBe(GREETING.en);
    expect(answer.frames.length).toBeGreaterThan(3);
    expect(finish(answer.frames)).toEqual(['stop']);
  });

  it('reads the expense document with the required record_expense call', () => {
    const answer = answerTo([{ role: 'user', content: [{ type: 'text', text: 'The document «expense-e2e.pdf».' }] }]);
    expect(toolOf(answer.frames).name).toBe('record_expense');
    expect(JSON.parse(toolOf(answer.frames).arguments)).toMatchObject({
      kind: 'invoice', supplier_name: 'Iberdrola Clientes', supplier_tax_id: 'A95758389', number: 'E2E-2026-01',
      vat_breakdown: [{ base: 100, rate: 21, tax: 21 }], total: 121, category: 'supplies', paid: false,
    });
  });

  it('keeps a marked document reading long enough to capture its pending state', () => {
    const answer = answerTo([{ role: 'user', content: [{ type: 'text', text: 'The document «expense-slow.pdf».' }] }]);
    expect(toolOf(answer.frames).name).toBe('record_expense');
    expect(answer.delayMs).toBe(3000);
  });

  it('matches the duplicate against the confirmed number after its correction', () => {
    const answer = answerTo([{ role: 'user', content: [{ type: 'text', text: 'The document «expense-duplicate.pdf».' }] }]);
    expect(JSON.parse(toolOf(answer.frames).arguments).number).toBe('E2E-2026-01-EDIT');
  });

  it('the format, the claim and a slow answer by their markers', () => {
    expect(textOf(answerTo([user('E2E-FORMAT')]).frames)).toBe(FORMAT_ANSWER.en);
    expect(textOf(answerTo([user('E2E-CLAIM')]).frames)).toBe(CLAIM_ANSWER.en);
    expect(textOf(answerTo([user('E2E-LINK')]).frames)).toBe(LINK_ANSWER.en);
    expect(answerTo([user('E2E-SLOW')]).delayMs).toBeGreaterThan(0);
    expect(answerTo([user('E2E-DOWN')]).status).toBe(500);
  });

  it('a write\'s outcome: done with its result, not done when the person said no', () => {
    expect(textOf(answerTo([user('x'), { role: 'tool', content: '{"id": "1"}' }]).frames)).toBe(DONE.en);
    expect(textOf(answerTo([user('x'), { role: 'tool', content: '{"error": {"code": "base.assistant_not_confirmed"}}' }]).frames)).toBe(NOT_DONE.en);
  });

  it('any write the spec names, with its data as written (E2E-ASK): the tool call in fragments; then the outcome', () => {
    const question = user('E2E-ASK base__access__settings_update {"pin_inactivity_minutes":10,"pin_length":6}');
    const asked = answerTo([question]);
    expect(toolOf(asked.frames)).toEqual({
      name: 'base__access__settings_update',
      arguments: '{"pin_inactivity_minutes":10,"pin_length":6}',
    });
    expect(finish(asked.frames)).toEqual(['tool_calls']);
    const cancelled = [question, { role: 'tool', content: '{"error": {"code": "base.assistant_not_confirmed"}}' }];
    expect(textOf(answerTo(cancelled).frames)).toBe(NOT_DONE.en);
  });

  it('a list it offers (E2E-OFFER), one line per « | », as text; the write named in it, only when the next question hears that list', () => {
    const offer = 'E2E-OFFER 1. Saturday at 20:00 | 2. Saturday at 21:30 | E2E-ASK reservation__reservation__create {"time":"21:30"}';
    const offered = answerTo([user(`A table for 4 on Saturday?\n${offer}`)]);
    const list = '1. Saturday at 20:00\n2. Saturday at 21:30\nE2E-ASK reservation__reservation__create {"time":"21:30"}';
    expect(textOf(offered.frames)).toBe(list);
    expect(finish(offered.frames)).toEqual(['stop']);
    // WHATSAPP_INBOX-F19: the guest's «the 2nd» comes with what was said before, their question and the list: its write is asked.
    const before = `Customer: A table for 4 on Saturday?\n  ${offer}\nBusiness: ${list.replaceAll('\n', '\n  ')}`;
    const picked = answerTo([user(`———\nthe 2nd\n———\n\n———\n${before}\n———\n`)]);
    expect(toolOf(picked.frames)).toEqual({ name: 'reservation__reservation__create', arguments: '{"time":"21:30"}' });
  });

  it('a one-line answer (E2E-OFFER) is said: the question that carries it has not heard it yet', () => {
    const said = 'En esta conversación solo he creado una cosa: Mesa 7.';
    expect(textOf(answerTo([user(`¿Qué has creado? E2E-OFFER ${said}`)]).frames)).toBe(said);
  });

  it('the outcome by the shape of the result: the Hub’s error envelope is a refusal, a word inside a result that ran is not', () => {
    const outcome = (content: string) => textOf(answerTo([user('x'), { role: 'tool', content }]).frames);
    // What the Hub sends when a tool did not run (`error_content`): cancelled, refused, failed with its fields.
    for (const code of ['base.assistant_not_confirmed', 'permission_denied', 'app_inactive', 'requires_elevation'])
      expect(outcome(JSON.stringify({ error: { code, message: 'No.' } })), code).toBe(NOT_DONE.en);
    expect(outcome(JSON.stringify({ error: { code: 'invalid_payload', message: 'Some data does not fit.', fields: { name: 'Required' } } }))).toBe(NOT_DONE.en);
    // A print job that ran: its row says it can be cancelled, and was not; it carries no error.
    const job = { id: '1', status: 'pending', cancellable: true, cancelled_at: null, cancel_reason: '', last_error: '', retryable: true };
    expect(outcome(JSON.stringify({ job, duplicate: false, skipped: null }))).toBe(DONE.en);
    expect(outcome(JSON.stringify({ status: 'refused_by_customer', denied: 0, error_count: 0 }))).toBe(DONE.en);
    // A result too long for the model, cut by the Hub (` …(cut)`): it ran.
    expect(outcome(`${JSON.stringify({ rows: [{ status: 'cancelled' }] })} …(cut)`)).toBe(DONE.en);
  });

  it('a chain: first a read, then a write, then the outcome', () => {
    const question = user('E2E-CHAIN Mesa 7');
    const asked = (name: string) => ({ role: 'assistant', content: '', tool_calls: [{ function: { name } }] });
    expect(toolOf(answerTo([question]).frames)).toEqual({ name: 'demo__item__list', arguments: '{}' });
    const read = [question, asked('demo__item__list'), { role: 'tool', content: '{"rows": []}' }];
    expect(toolOf(answerTo(read).frames)).toEqual({ name: 'demo__item__create', arguments: '{"name":"Mesa 7"}' });
    const written = [...read, asked('demo__item__create'), { role: 'tool', content: '{"id": "1"}' }];
    expect(textOf(answerTo(written).frames)).toBe(DONE.en);
  });

  it('two reads in one answer (E2E-READS): each with its index and its own id; then, each result back by its call, what both say', () => {
    const question = user('E2E-READS');
    const asked = answerTo([question]);
    const [listed, counted] = callsOf(asked.frames);
    expect([listed.name, listed.arguments, counted.name, counted.arguments]).toEqual(['demo__item__list', '{}', 'demo__item__list', '{"status":"open"}']);
    expect(listed.id && counted.id && listed.id !== counted.id).toBeTruthy();
    expect(finish(asked.frames)).toEqual(['tool_calls']);
    const both = { role: 'assistant', content: '', tool_calls: [{ id: 'r1', function: { name: 'hub_read' } }, { id: 'r2', function: { name: 'hub_read' } }] };
    // As the assistant of the browser answers a read: its operation and what it returned.
    const rows = { role: 'tool', tool_call_id: 'r1', content: '{"operation": "demo.item.list", "result": {"rows": [{}, {}, {}]}}' };
    const open = { role: 'tool', tool_call_id: 'r2', content: '{"operation": "demo.item.list", "result": {"rows": [{}]}}' };
    expect(textOf(answerTo([question, both, rows, open]).frames)).toBe(READS_SAID.en(3, 1));
    expect(textOf(answerTo([IN.es, question, both, rows, open]).frames)).toBe(READS_SAID.es(3, 1));
    // Each result is read by its own call, never by its place: swapped, each call still gets its own.
    expect(textOf(answerTo([question, both, { ...rows, tool_call_id: 'r2' }, { ...open, tool_call_id: 'r1' }]).frames)).toBe(READS_SAID.en(1, 3));
    // A result nobody asked for answers no call, even where the second read's would be.
    expect(textOf(answerTo([question, { ...both, tool_calls: both.tool_calls.slice(0, 1) }, rows, open]).frames)).toBe(READS_MISSING.en);
  });

  it('reads the question from a message with attachments', () => {
    const parts = [{ type: 'text', text: 'E2E-FORMAT' }, { type: 'text', text: '[Attachment: a.md]' }];
    expect(textOf(answerTo([{ role: 'user', content: parts }]).frames)).toBe(FORMAT_ANSWER.en);
  });

  it('reads the words of the person, without what the Hub says beside them of the open page', () => {
    const page = { type: 'text', text: '[From the app, not written by the person: …]\n{"sheet_propose": {}}' };
    const content = [{ type: 'text', text: 'E2E-ASK demo__item__create {"name":"Mesa"}' }, page];
    expect(toolOf(answerTo([{ role: 'user', content }]).frames)).toEqual({ name: 'demo__item__create', arguments: '{"name":"Mesa"}' });
  });
});

describe('answerTo — in the language of the request (hub#1025)', () => {
  it('reads the language the Hub asks for; without one, or with one it does not speak, English (the source)', () => {
    expect(languageOf([IN.es, user('hola')])).toBe('es');
    expect(languageOf([IN.en, user('hola')])).toBe('en');
    expect(languageOf([user('hola')])).toBe('en');
    expect(languageOf([system('French'), user('bonjour')])).toBe('en');
  });

  it('reads the language as the assistant of the browser asks it, in the last line of its instructions', () => {
    const browser = (name: string) => ({ role: 'system', content: `Rules.\n\nAlways answer in the person's language: ${name}.` });
    expect(languageOf([browser('Spanish'), user('hola')])).toBe('es');
    expect(languageOf([browser('English'), user('hola')])).toBe('en');
  });

  it('each of its texts is its own in each language, never the other one’s', () => {
    for (const said of [GREETING, DONE, NOT_DONE, SLOW_ANSWER, FORMAT_ANSWER, CLAIM_ANSWER, LINK_ANSWER]) expect(said.en).not.toBe(said.es);
    // What the specs read after a write: the Spanish ones as they always did, the English ones in English.
    expect([DONE.es, NOT_DONE.es, DONE.en, NOT_DONE.en]).toEqual(['Hecho.', 'No lo he hecho.', 'Done.', 'I have not done it.']);
  });

  for (const language of LANGUAGES) {
    const asked = (...messages: Record<string, unknown>[]) => answerTo([IN[language], ...messages] as Parameters<typeof answerTo>[0]);

    it(`in ${language}: a write cancelled is not done, one that ran is done (BASE-F97)`, () => {
      const question = user('E2E-ASK online_booking__booking__cancel {"id":"1"}');
      expect(toolOf(asked(question).frames).name).toBe('online_booking__booking__cancel');
      expect(textOf(asked(question, requested('online_booking__booking__cancel'), NOT_CONFIRMED).frames)).toBe(NOT_DONE[language]);
      expect(textOf(asked(question, requested('online_booking__booking__cancel'), { role: 'tool', content: '{"id": "1"}' }).frames)).toBe(DONE[language]);
    });

    it(`in ${language}: the greeting, the format, the claim and the slow answer`, () => {
      expect(textOf(asked(user('hola')).frames)).toBe(GREETING[language]);
      expect(textOf(asked(user('E2E-FORMAT')).frames)).toBe(FORMAT_ANSWER[language]);
      expect(textOf(asked(user('E2E-CLAIM')).frames)).toBe(CLAIM_ANSWER[language]);
      expect(textOf(asked(user('E2E-SLOW')).frames)).toBe(SLOW_ANSWER[language]);
    });
  }
});

/** One request without keep-alive (`fetch` leaves its sockets' timers armed past the test): status, type, body. */
function call(url: string, method = 'GET', body?: string): Promise<{ status: number; type: string; text: string }> {
  return new Promise((resolve, reject) => {
    const outgoing = request(url, { method, agent: false }, (response) => {
      const parts: Buffer[] = [];
      response.on('data', (part: Buffer) => parts.push(part));
      response.on('end', () => resolve({
          status: response.statusCode ?? 0,
          type: String(response.headers['content-type']),
          text: Buffer.concat(parts).toString('utf8'),
        }));
    });
    outgoing.on('error', reject);
    outgoing.end(body);
  });
}

describe('startProvider', () => {
  let provider: Provider;
  beforeAll(async () => {
    provider = await startProvider(0);
  });
  afterAll(() => provider.close());

  it('serves the models and a streamed answer, and records what came', async () => {
    const models = JSON.parse((await call(`${provider.url}/models`)).text) as { data: { id: string }[] };
    expect(models.data.map((model) => model.id)).toEqual(['gpt-e2e-large', 'gpt-e2e-mini']);
    const stream = await call(`${provider.url}/chat/completions`, 'POST', JSON.stringify({ messages: [user('hola')], stream: true }));
    expect(stream.type).toBe('text/event-stream');
    expect(stream.text.trim().endsWith('data: [DONE]')).toBe(true);
    expect(provider.seen.map((s) => s.path)).toEqual(['/v1/models', '/v1/chat/completions']);
  });
});
