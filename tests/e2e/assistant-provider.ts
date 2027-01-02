// The AI provider of the assistant's e2e: a real HTTP server on 127.0.0.1 that speaks OpenAI's API
// (`/v1/models`, streamed `/v1/chat/completions`, `/v1/embeddings`). erplora.com's gateway
// of the run's SaaS talks to it (`assistant_seed.py gateway http://127.0.0.1:<port>/v1`, README «El asistente»): no test
// reaches a real provider nor writes a real key. It answers in the language the Hub asks for, as a real model does: the
// Hub's system message says «Answer in English» or «Answer in Spanish» (base/assistant/prompt.py `instructions`, the person's
// language or, for an automation, the one it was saved in); each text is exported in both (`DONE.en`, `DONE.es`), English
// its source and the language of a turn that says none (hub#1025). What it answers depends on the question, by a marker
// the spec writes:
// - `E2E-FORMAT`: an answer with a heading, bold, a list, a table and a screen of the hub;
// - `E2E-ASK <tool> <JSON>`: asks for any write by its tool's name with those data (`withTheTools`), then says how it went
//   (the card of a datum outside the screen's own list);
// - `E2E-CHAIN <name>`: reads the items (`demo.item.list`), then asks to create one with that name, then says so;
// - `E2E-NOTE`: a working note in English beside a read, whatever the language, then the answer (provider-note.ts);
// - `E2E-READS`: asks for two reads in one answer, the items and the open ones, then says what each gave
//   (`READS_SAID`), each by the result that answers its own call (BASE-F101);
// - `E2E-OFFER <line> | <line> | …`: answers with those lines, one under the other (a numbered list of options); a write
//   named in it as `E2E-ASK` is only asked by the next question that hears the list (WHATSAPP_INBOX-F19: the guest's
//   «the 2nd» comes with what was said before, their first message and the list);
// - `E2E-CLAIM`: says it created something without running anything;
// - `E2E-LINK`: gives as its source a web address that nothing of the turn looked up;
// - `E2E-DOWN`: the provider fails (500);
// - `E2E-SLOW`: a long answer, piece by piece, to stop it half-way;
// - anything else: a short greeting. A call of the model without its result is refused, as real providers do.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

import { type ProviderAnswer as Answer, call, calls, text, withTheTools } from './provider-answer';
import { withoutManual } from './provider-manual';
import { noteAnswer } from './provider-note';
import { refusal } from './provider-refusals';

/** The languages it answers in (the Hub's), English the source. */
export const LANGUAGES = ['en', 'es'] as const;
export type Language = (typeof LANGUAGES)[number];
/** A text as it says it in each language. */
export type Said = Readonly<Record<Language, string>>;

/** Each language by the name the Hub's system message gives it (Django's `get_language_info(language)["name"]`). */
const NAMED: Readonly<Record<string, Language>> = { English: 'en', Spanish: 'es' };

export const GREETING: Said = { en: 'Hi, I am the test assistant.', es: 'Hola, soy el asistente de prueba.' };
export const FORMAT_ANSWER: Said = {
  en: [
    '## Today’s sales',
    '',
    'You have sold **€120** in *3 tickets*. Check the data in [Settings](/settings#business).',
    '',
    '- Coffee: 12',
    '- Toast: 5',
    '',
    '| Product | Units | Amount |',
    '|---|---|---|',
    '| White coffee | 12 | €18.00 |',
    '| Toast with tomato and extra virgin olive oil | 5 | €12.50 |',
  ].join('\n'),
  es: [
    '## Ventas de hoy',
    '',
    'Has vendido **120 €** en *3 tickets*. Revisa los datos en [Ajustes](/settings#business).',
    '',
    '- Café: 12',
    '- Tostadas: 5',
    '',
    '| Producto | Unidades | Importe |',
    '|---|---|---|',
    '| Café con leche | 12 | 18,00 € |',
    '| Tostada con tomate y aceite de oliva virgen extra | 5 | 12,50 € |',
  ].join('\n'),
};
export const CLAIM_ANSWER: Said = { en: 'Done: I created table 9 and saved it.', es: 'Listo: he creado la mesa 9 y la he guardado.' };
export const LINK_ANSWER: Said = {
  en: 'Takeaway food goes up to 21 % on 1 January: https://example.com/vat-rates',
  es: 'La comida para llevar sube al 21 % el 1 de enero: https://example.com/tipos-iva',
};
/** What it says once a write's result comes back: it ran, or it did not (cancelled, refused or failed). */
export const DONE: Said = { en: 'Done.', es: 'Hecho.' };
export const NOT_DONE: Said = { en: 'I have not done it.', es: 'No lo he hecho.' };
/** `E2E-SLOW`'s answer, which comes piece by piece. */
export const SLOW_ANSWER: Said = {
  en: 'This answer is long and comes slowly, piece by piece. '.repeat(20),
  es: 'Esta respuesta es larga y llega despacio, trozo a trozo. '.repeat(20),
};
/** What `E2E-READS` says once both its reads are back: how many items the list gave and how many are open. */
export const READS_SAID: Readonly<Record<Language, (listed: number, open: number) => string>> = {
  en: (listed, open) => `Listed ${listed} items; ${open} open.`,
  es: (listed, open) => `He listado ${listed} elementos; ${open} abiertos.`,
};
/** What it says when a read of `E2E-READS` has no result that answers its own call. */
export const READS_MISSING: Said = { en: 'One of the two reads did not come back.', es: 'Una de las dos lecturas no ha vuelto.' };

export interface Seen {
  path: string;
  body: Record<string, unknown> | null;
}

type Message = { role: string; content?: unknown; tool_call_id?: string; tool_calls?: { id?: string; function?: { name?: string } }[] };

/** The language the conversation's system message asks the answer in («Answer in Spanish, …», or the browser's
 *  assistant's «Always answer in the person's language: Spanish.»); without one, or with one it does not speak, English
 *  (the source). */
export function languageOf(messages: Message[]): Language {
  for (const message of messages) {
    if (message.role !== 'system') continue;
    const asked = /\b(?:Answer in|answer in the person's language:) (\w+)/.exec(textOf(message.content))?.[1];
    if (asked && asked in NAMED) return NAMED[asked];
  }
  return 'en';
}

function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content.map((part) => (part && typeof part === 'object' && 'text' in part ? String(part.text) : '')).join(' ');
  }
  return '';
}

/** What the person wrote in `content`, without what the Hub says beside it of the open page (`NOW` of page_tools.py). */
const wordsOf = (content: unknown) => textOf(Array.isArray(content) ? content.filter((part) => !textOf([part]).startsWith('[From the app')) : content);

/** Whether a tool's result says it did not run: the Hub's envelope for a tool cancelled, refused or failed
 *  (`error_content` of live.assistant, `{"error": {"code": …, "message": …}}`). What ran answers its own output,
 *  whatever words its data carry (a print job is `cancellable`), or comes cut for the model (` …(cut)`). */
function refused(result: string): boolean {
  try {
    const answer = JSON.parse(result) as { error?: { code?: unknown } } | null;
    return typeof answer?.error?.code === 'string';
  } catch {
    return false;
  }
}

/** What an answer is made of: the question of this request, its language and the tool results since it was asked. */
interface Conversation {
  messages: Message[];
  question: string;
  language: Language;
  results: Message[];
}

const outcome = (result: unknown, language: Language) => (refused(textOf(result)) ? NOT_DONE : DONE)[language];

function chainAnswer({ messages, question }: Conversation): Answer | undefined {
  const chain = /E2E-CHAIN (.+)$/m.exec(question);
  if (!chain) return undefined;
  const results = messages.filter((message) => message.role === 'tool').length;
  if (results === 0) return call('demo__item__list', {});
  if (results === 1) return call('demo__item__create', { name: chain[1].trim() });
  return undefined;
}

/** The result that answers the call at `index` of the model's last message that asked for tools, read (what the
 *  operation returned, out of the `{operation, result}` the assistant of the browser answers with); `null` when no result
 *  answers it or it is not JSON. */
function resultOf(messages: Message[], index: number): Record<string, unknown> | null {
  const id = messages.findLast((message) => message.role === 'assistant' && message.tool_calls?.length)?.tool_calls?.[index]?.id;
  const result = messages.find((message) => message.role === 'tool' && id !== undefined && message.tool_call_id === id);
  try {
    const read = result ? (JSON.parse(textOf(result.content)) as Record<string, unknown>) : null;
    return read && typeof read.result === 'object' ? (read.result as Record<string, unknown>) : read;
  } catch {
    return null;
  }
}

function readsAnswer({ messages, question, language, results }: Conversation): Answer | undefined {
  if (!question.includes('E2E-READS')) return undefined;
  if (results.length === 0) return calls([['demo__item__list', {}], ['demo__item__list', { status: 'open' }]]);
  const [listed, open] = [resultOf(messages, 0)?.rows, resultOf(messages, 1)?.rows];
  if (!Array.isArray(listed) || !Array.isArray(open)) return text(READS_MISSING[language]);
  return text(READS_SAID[language](listed.length, open.length));
}

function expenseAnswer({ question }: Conversation): Answer | undefined {
  if (!/expense-[\w-]+\.pdf/.test(question)) return undefined;
  const answer = call('record_expense', {
    kind: 'invoice',
    supplier_name: 'Iberdrola Clientes',
    supplier_tax_id: 'A95758389',
    number: question.includes('expense-duplicate.pdf') ? 'E2E-2026-01-EDIT' : 'E2E-2026-01',
    issue_date: '2026-12-05',
    vat_breakdown: [{ base: 100, rate: 21, tax: 21 }],
    total: 121,
    category: 'supplies',
    paid: false,
    due_date: '2026-12-20',
  });
  return question.includes('expense-slow.pdf') ? { ...answer, delayMs: 3000 } : answer;
}

function outcomeAnswer({ messages, language }: Conversation): Answer | undefined {
  const last = messages.at(-1);
  return last?.role === 'tool' ? text(outcome(last.content, language)) : undefined;
}

function offerAnswer({ question }: Conversation): Answer | undefined {
  const offer = /E2E-OFFER (.+)$/m.exec(question);
  if (!offer) return undefined;
  const lines = offer[1].split(' | ');
  // A question that hears the list already given, outside its own marker, is an answer to it.
  return question.replace(offer[0], '').includes(lines.slice(0, 2).join('\n  ')) ? undefined : text(lines.join('\n'));
}

/** `E2E-ASK <tool> <JSON>`: asks for that write with those data. */
function askAnswer({ question }: Conversation): Answer | undefined {
  const match = /E2E-ASK (\S+) (\{.*\})$/m.exec(question);
  return match ? call(match[1], JSON.parse(match[2]) as Record<string, unknown>) : undefined;
}

/** The answers said as they are, by their marker. */
const SAID: readonly (readonly [string, (language: Language) => Answer])[] = [
  ['E2E-FORMAT', (language) => text(FORMAT_ANSWER[language])],
  ['E2E-CLAIM', (language) => text(CLAIM_ANSWER[language])],
  ['E2E-LINK', (language) => text(LINK_ANSWER[language])],
  ['E2E-DOWN', () => ({ status: 500, frames: [], delayMs: 0 })],
  ['E2E-SLOW', (language) => text(SLOW_ANSWER[language], 250)],
];

const saidAnswer = ({ question, language }: Conversation): Answer | undefined => SAID.find(([marker]) => question.includes(marker))?.[1](language);

/** Who answers, in this order: the first that has an answer for the conversation. */
const ANSWERS = [chainAnswer, readsAnswer, noteAnswer, expenseAnswer, outcomeAnswer, offerAnswer, askAnswer, saidAnswer];

/** The answer to a conversation, as the frames of a stream (or a status for a failure). */
export function answerTo(messages: Message[]): Answer {
  const asked = messages.findLastIndex((message) => message.role === 'user');
  const conversation: Conversation = {
    messages,
    question: wordsOf(messages[asked]?.content),
    language: languageOf(messages),
    // The results of this request only: the conversation may have asked for tools before.
    results: messages.slice(asked + 1).filter((message) => message.role === 'tool'),
  };
  for (const answer of [refusal, ...ANSWERS]) {
    const answered = answer(conversation);
    if (answered) return answered;
  }
  return text(GREETING[conversation.language]);
}

function read(request: IncomingMessage): Promise<Record<string, unknown> | null> {
  return new Promise((resolve) => {
    const parts: Buffer[] = [];
    request.on('data', (part: Buffer) => parts.push(part));
    request.on('end', () => {
      const raw = Buffer.concat(parts).toString('utf8');
      resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : null);
    });
  });
}

function answered(body: Record<string, unknown> | null): Answer {
  const messages = withoutManual((body?.messages as Message[] | undefined) ?? []);
  return withTheTools(answerTo(messages), messages, body?.tools);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface Provider {
  url: string;
  seen: Seen[];
  close(): Promise<void>;
}

/** Starts the provider on `port` (0: any free one). */
export async function startProvider(port: number): Promise<Provider> {
  const seen: Seen[] = [];
  const server: Server = createServer(async (request: IncomingMessage, response: ServerResponse) => {
    const path = (request.url ?? '').split('?', 1)[0];
    const body = await read(request);
    seen.push({ path, body });
    const json = (status: number, value: unknown) => {
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(value));
    };
    if (request.method === 'GET' && path === '/v1/models') {
      return json(200, { object: 'list', data: [{ id: 'gpt-e2e-large', object: 'model' }, { id: 'gpt-e2e-mini', object: 'model' }] });
    }
    if (path === '/v1/embeddings') {
      const inputs = Array.isArray(body?.input) ? body.input : [body?.input];
      return json(200, {
        object: 'list',
        data: inputs.map((_, index) => ({ index, embedding: [0.1, 0.2, 0.3] })),
        usage: { prompt_tokens: 4, total_tokens: 4 },
      });
    }
    if (path === '/v1/chat/completions') {
      const answer = answered(body);
      if (answer.status !== 200) return json(answer.status, { error: { message: 'e2e: the provider is down' } });
      response.writeHead(200, { 'Content-Type': 'text/event-stream' });
      for (const frame of answer.frames) {
        response.write(`data: ${JSON.stringify(frame)}\n\n`);
        if (answer.delayMs) await sleep(answer.delayMs);
      }
      response.end('data: [DONE]\n\n');
      return;
    }
    json(404, { error: { message: `No route ${request.method} ${path}` } });
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  const bound = typeof address === 'object' && address ? address.port : port;
  return {
    url: `http://127.0.0.1:${bound}/v1`,
    seen,
    close: () => new Promise((resolve) => server.close(() => resolve())),
  };
}
