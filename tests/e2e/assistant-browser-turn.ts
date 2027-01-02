// One owner message of a scenario and everything the assistant did after it, as the score reads it
// (assistant-scenario-score.ts): the model's calls come in each round's `done`, and what each one answered in the
// conversation the page sends with the next round (`/api/assistant/browser/turn`). A read or a write of the API
// (`hub_read`, `hub_write`) is named by its operation, with its input as the arguments; the other tools keep their
// names. And a card as the owner reads it on the screen, for the simulated owner (assistant-owner.ts). Pure, so Vitest
// proves it (assistant-browser-turn.test.ts).
import { type Executed, observe, parseFrames } from './assistant-battery.ts';
import type { BenchCall } from './assistant-bench.ts';
import type { ScenarioTurn, SeenCard } from './assistant-scenario-score.ts';

export interface Pending {
  call_id: string;
  name: string;
  arguments: string;
}

type Raw = Record<string, unknown>;

const KIND: Record<string, Executed['kind']> = { hub_read: 'query', hub_write: 'command' };
const NOT_CONFIRMED = 'base.assistant_not_confirmed';
/** A write the page turned down by itself (no such operation, a read, or no `summary` for the card). */
const PAGE_FAILED = 'assistant.page_tool_failed';

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);

function parsed(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

/** Every call the model asked for in the turn's rounds, in order. */
export function pendingOf(bodies: string[]): Pending[] {
  return bodies
    .flatMap(parseFrames)
    .filter((frame) => frame.type === 'done')
    .flatMap((frame) => (Array.isArray(frame.pending) ? (frame.pending as Raw[]) : []))
    .map((call) => ({ call_id: String(call.call_id ?? ''), name: String(call.name ?? ''), arguments: String(call.arguments ?? '') }));
}

/** What each call answered the model, by its id: the tool messages of the conversations the page sent. */
export function resultsOf(sent: string[]): Map<string, string> {
  const results = new Map<string, string>();
  for (const body of sent) {
    const messages = (parsed(body) as Raw | undefined)?.messages;
    if (!Array.isArray(messages)) continue;
    for (const message of messages as Raw[]) if (message.role === 'tool') results.set(String(message.tool_call_id), String(message.content ?? ''));
  }
  return results;
}

/** The code of the error a tool answered, or '' when it answered something else. */
export function errorCode(content: string): string {
  const answer = parsed(content);
  return isObject(answer) && isObject(answer.error) ? String(answer.error.code ?? '') : '';
}

/** Whether a write was turned down before its card, by the page or by what the server knew against it
 *  (`base/frontend/lib/assistant-check.ts`): the person was never asked. */
function beforeTheCard(content: string | undefined): boolean {
  const answer = parsed(content ?? '');
  return errorCode(content ?? '') === PAGE_FAILED || (isObject(answer) && answer.card_shown === false);
}

function ended(content: string | undefined): Pick<BenchCall, 'outcome' | 'code'> {
  if (content === undefined) return { outcome: 'pending', code: '' };
  const code = errorCode(content);
  if (!code) return { outcome: 'ok', code: '' };
  return { outcome: code === NOT_CONFIRMED ? 'cancelled' : 'error', code };
}

function fieldKind(value: unknown): string {
  if (value === null) return 'empty';
  if (Array.isArray(value)) return 'list';
  if (typeof value === 'object') return 'object';
  return typeof value === 'boolean' ? 'bool' : 'text';
}

/** The card of a write as the page shows it: the operation and what will be sent, as it is. */
function cardOf(operation: string, input: unknown): SeenCard {
  const fields = Object.entries(isObject(input) ? input : {}).map(([name, value]) => ({ name, label: name, kind: fieldKind(value), value }));
  const [app] = operation.split('.');
  return { operation, title: `${operation.split('.').at(-1) ?? ''} (${app})`, risk: 'normal', arguments: input, fields };
}

interface Read {
  call: BenchCall;
  executed: Executed | null;
  card: SeenCard | null;
}

function readOf(asked: Pending, content: string | undefined): Read {
  const args = parsed(asked.arguments || '{}');
  const kind = KIND[asked.name];
  const end = ended(content);
  if (!kind || !isObject(args)) return { call: { name: asked.name, arguments: args, ...end }, executed: null, card: null };
  const operation = String(args.operation ?? '').replace(/!$/, '');
  const input = args.input ?? {};
  const shown = kind === 'command' && end.outcome !== 'pending' && !beforeTheCard(content);
  return {
    call: { name: operation, arguments: input, ...end },
    executed: end.outcome === 'pending' ? null : { name: operation, kind, ...end },
    card: shown ? cardOf(operation, input) : null,
  };
}

/** The owner's message and what the assistant did after it, from its rounds (`bodies`) and what the page sent (`sent`). */
export function browserTurn(owner: string, bodies: string[], sent: string[]): ScenarioTurn {
  const results = resultsOf(sent);
  const reads = pendingOf(bodies).map((asked) => readOf(asked, results.get(asked.call_id)));
  const seen = observe(bodies);
  return {
    owner,
    assistant: seen.text.trim(),
    calls: reads.map((read) => read.call),
    cards: reads.flatMap((read) => (read.card ? [read.card] : [])),
    executed: reads.flatMap((read) => (read.executed ? [read.executed] : [])),
    errors: seen.errors,
  };
}

function shown(field: SeenCard['fields'][number], language: string): string | null {
  const { value } = field;
  if (field.kind === 'money' && typeof value === 'number') {
    const euros = (value / 100).toFixed(2);
    return `${language === 'es' ? euros.replace('.', ',') : euros} €`;
  }
  if (Array.isArray(value)) return value.every((item) => typeof item !== 'object') ? value.join(', ') : null;
  if (value === null || value === undefined || value === '' || typeof value === 'object') return null;
  return String(value);
}

/** The card as the owner reads it: what it does, its app and its plain values (an amount in euros). */
export function cardLine(card: SeenCard, language: string): string {
  const values = card.fields
    .map((field) => [field.label, shown(field, language)] as const)
    .filter((pair): pair is readonly [string, string] => pair[1] !== null)
    .map(([label, value]) => `${label}: ${value}`);
  return values.length ? `${card.title} — ${values.join('; ')}` : card.title;
}
