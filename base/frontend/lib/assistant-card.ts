// The card of a write of the assistant that works from the browser: the sentence the model wrote for the person and,
// below, every datum that is really sent as the screens say it, so the person can check that both say the same.
import { type AssistantCard, assistantMessages, formatDateTime, formatMoney, formatTimeOfDay } from '@erplora/ui/components';

import type { DatumWords } from '../operations/catalog';
import { type CardWords, moneyOf, recordName } from './assistant-card-words';

export interface CardOf {
  operation: string;
  app: string;
  app_name: string;
  input: Record<string, unknown>;
}

/** Where a datum is said: the words of its object, and the object itself. */
type Place = CardWords & { beside: CardOf['input'] };

const HIDDEN = '••••••••';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MOMENT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

/** A day, an hour or a moment in the language of the person; any other text, as it is. */
function textOf(text: string, zone: string | undefined): string {
  const language = document.documentElement.lang || 'en';
  if (DAY.test(text)) return formatDateTime(text, language, { only: 'day', timeZone: 'UTC' });
  const moment = MOMENT.exec(text);
  if (!moment) return formatTimeOfDay(text, language);
  // With no zone it is already the hour of the clock: read and written in the same one, it does not move.
  return moment[1] ? formatDateTime(text, language, { timeZone: zone }) : formatDateTime(`${text}Z`, language, { timeZone: 'UTC' });
}

function yesOrNo(value: boolean): string {
  const language = document.documentElement.lang.split('-')[0];
  const words = (Object.hasOwn(assistantMessages, language) ? assistantMessages[language as 'en'] : assistantMessages.en).assistant.card;
  return value ? words.yes : words.no;
}

/** A figure with every decimal it is sent with: rounded, it would not be what is checked. */
function figureOf(value: string | number): string {
  const figure = Number(value);
  if (value === '' || !Number.isFinite(figure)) return String(value);
  return new Intl.NumberFormat(document.documentElement.lang || 'en', { maximumFractionDigits: 20, useGrouping: 'always' }).format(figure);
}

/** A datum by what its operation says it is: a secret, an option, an amount, a figure or a record; nothing when it is
 *  none of them, or its currency or its record cannot be known. */
async function saidAs(value: string | number, words: DatumWords, at: Place): Promise<string | undefined> {
  if (words.secret) return HIDDEN;
  if (Object.hasOwn(words.options, value)) return words.options[value];
  if (words.money && typeof value === 'number') return at.money && formatMoney(value, document.documentElement.lang || 'en', at.money);
  if (words.number) return figureOf(value);
  return words.refers && typeof value === 'string' ? recordName(value, words.refers, at) : undefined;
}

async function listOf(items: unknown[], words: DatumWords | undefined, at: Place): Promise<string> {
  const said = await Promise.all(items.map((item) => valueOf(item, words, at)));
  return said.join(said.some((item) => item.includes(',')) ? '; ' : ', ');
}

async function valueOf(value: unknown, words: DatumWords | undefined, at: Place): Promise<string> {
  if (typeof value === 'boolean') return yesOrNo(value);
  if (typeof value === 'string' || typeof value === 'number') {
    const said = value !== '' && words ? await saidAs(value, words, at) : undefined;
    return (said ?? textOf(String(value), at.zone)) || '—';
  }
  if (Array.isArray(value)) return (await listOf(value, words, at)) || '—';
  return (await linesOf((value ?? {}) as CardOf['input'], { ...at, fields: words?.fields ?? {} })).join(' · ') || '—';
}

/** `guest_phone` → `Guest phone`: a datum its operation has no words for. */
function nameOf(field: string): string {
  const words = field.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

async function linesOf(input: CardOf['input'], at: CardWords): Promise<string[]> {
  const place = { ...at, money: await moneyOf(input, at), beside: input };
  return Promise.all(
    Object.entries(input).map(async ([name, value]) => {
      const words = Object.hasOwn(at.fields, name) ? at.fields[name] : undefined;
      return `${words?.label || nameOf(name)}: ${await valueOf(value, words, place)}`;
    }),
  );
}

/** The card: `summary` in one line and, below, the lines of what is sent, in the words of its operation. */
export async function writeCard({ operation, app, app_name, input }: CardOf, summary: string, words: CardWords): Promise<AssistantCard> {
  const sentence = summary.replace(/\s+/g, ' ').trim();
  const lines = await linesOf(input, words);
  const value = [sentence, ...(lines.length ? ['', ...lines] : [])].join('\n');
  return {
    operation,
    app,
    app_name,
    action: operation.split('.').at(-1) ?? '',
    risk: 'normal',
    fields: [{ name: 'summary', label: '', kind: 'text', value }],
    count: null,
    confirm_word: '',
    blocked: false,
  };
}
