// The card of a write of the assistant that works from the browser: the sentence the model wrote for the person and,
// below, every datum that is really sent as the screens say it, so the person can check that both say the same; in the
// words of its app when it declares them.
import { type AssistantCard, type AssistantField, assistantMessages, formatDateTime, formatMoney, formatTimeOfDay } from '@erplora/ui/components';

import type { DatumWords } from '../../../frontend/generated/operation-types/base';
import { saidData } from './assistant-card-said';
import { type CardWords, type DatumAt, moneyOf, recordName } from './assistant-card-words';

export interface CardOf {
  operation: string;
  app: string;
  app_name: string;
  input: Record<string, unknown>;
  /** Its data as its app says them, worked out by the Hub; none when it says none of its own. */
  said?: AssistantField[] | null;
}

/** The read that says each text of the data of another operation a datum holds (a step's `params`, which may carry
 *  data of its automation), and where that datum is. */
interface Texts {
  refers: NonNullable<DatumWords['refers']>;
  at: DatumAt;
}

/** Where the data of an object are said: the words of the object and, inside a datum that has it, `texts`. */
type Within = CardWords & { path?: string; texts?: Texts };

/** Where a datum is said: the words of its object, the object itself and the path of the datum. */
type Place = Within & DatumAt;

const HIDDEN = '••••••••';
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MOMENT = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/;

/** A day, an hour or a moment in the language of the person; any other text, as it is. A moment may come with a space
 *  between its day and its hour, as the API takes it. */
function textOf(said: string, zone: string | undefined): string {
  const language = document.documentElement.lang || 'en';
  if (DAY.test(said)) return formatDateTime(said, language, { only: 'day', timeZone: 'UTC' });
  const moment = MOMENT.exec(said);
  if (!moment) return formatTimeOfDay(said, language);
  const text = said.replace(' ', 'T');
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
  return words.refers ? recordName(String(value), words.refers, at) : undefined;
}

async function listOf(items: unknown[], words: DatumWords | undefined, at: Place): Promise<string> {
  const said = await Promise.all(items.map((item) => valueOf(item, words, at)));
  return said.join(said.some((item) => item.includes(',')) ? '; ' : ', ');
}

/** The words an object is said with: those of the operation the datum beside it names (the data a step sends), else its
 *  own. */
async function objectWords(words: DatumWords | undefined, at: Place): Promise<Within> {
  const operation = words?.input_of ? at.beside[words.input_of] : undefined;
  const told = typeof operation === 'string' ? await at.read('base.operation.words', { operation }) : undefined;
  const fields = told?.fields as CardWords['fields'] | undefined;
  const texts = words?.input_of && words.refers ? { refers: words.refers, at } : at.texts;
  return fields && typeof operation === 'string' ? { ...at, operation, fields, path: undefined, texts } : { ...at, fields: words?.fields ?? {}, texts };
}

/** A text or a figure by its words; else, a text by the read of the texts it is among; else, as it is. */
async function scalarOf(value: string | number, words: DatumWords | undefined, at: Place): Promise<string> {
  const said = value !== '' && words ? await saidAs(value, words, at) : undefined;
  const texts = said === undefined && typeof value === 'string' && value !== '' ? at.texts : undefined;
  const named = texts && (await recordName(String(value), texts.refers, texts.at));
  return (said ?? named ?? textOf(String(value), at.zone)) || '—';
}

/** An object its app names in words (a condition) by them; any other, or one that cannot be named, by its data. */
async function objectOf(value: CardOf['input'], words: DatumWords | undefined, at: Place): Promise<string> {
  const named = words?.refers && !words.input_of ? await recordName(JSON.stringify(value), words.refers, at) : undefined;
  return named ?? ((await linesOf(value, await objectWords(words, at))).join(' · ') || '—');
}

async function valueOf(value: unknown, words: DatumWords | undefined, at: Place): Promise<string> {
  if (typeof value === 'boolean') return yesOrNo(value);
  if (typeof value === 'string' || typeof value === 'number') return scalarOf(value, words, at);
  if (Array.isArray(value)) return (await listOf(value, words, at)) || '—';
  return objectOf((value ?? {}) as CardOf['input'], words, at);
}

/** `guest_phone` → `Guest phone`: a datum its operation has no words for. */
function nameOf(field: string): string {
  const words = field.replaceAll('_', ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const given = (value: unknown) => value !== undefined && value !== null && value !== '';

/** Each datum of `input`, by its label and its value; a record another datum of `input` names instead, the key of an
 *  attempt and a datum of the system, not at all. `at` has the path of `input` when it is the object of a datum. */
async function dataOf(input: CardOf['input'], at: Within): Promise<AssistantField[]> {
  const place = { ...at, money: await moneyOf(input, at), beside: input };
  const words = (name: string) => (Object.hasOwn(at.fields, name) ? at.fields[name] : undefined);
  const unseen = (name: string) => words(name)?.hidden || words(name)?.refers?.unless.some((other) => given(input[other]));
  const shown = Object.entries(input).filter(([name]) => !unseen(name));
  return Promise.all(
    shown.map(async ([name, value]) => {
      const path = at.path ? `${at.path}.${name}` : name;
      return { name, label: words(name)?.label || nameOf(name), kind: 'text' as const, titled: true, value: await valueOf(value, words(name), { ...place, path }) };
    }),
  );
}

const lineOf = ({ label, value }: AssistantField) => `${label}: ${value}`;
const linesOf = async (input: CardOf['input'], at: CardWords) => (await dataOf(input, at)).map(lineOf);

type Sent = Pick<CardOf, 'input' | 'said'>;

/** The data of the card: as the app of the write says them or, when it says none, each one that is sent. */
const shownData = ({ input, said }: Sent, words: CardWords) => (said ? saidData(said, words, () => dataOf(input, words)) : dataOf(input, words));

/** What a dangerous write asks to type, how many records or else the word, and each datum in a line of its own. */
async function dangerous({ input, said }: Sent, sentence: string, words: CardWords): Promise<Pick<AssistantCard, 'fields' | 'count' | 'confirm_word'>> {
  const count = Array.isArray(input.ids) && input.ids.length ? input.ids.length : null;
  const summary: AssistantField = { name: 'summary', label: words.t('base.assistant.card.summary'), kind: 'text', titled: true, value: sentence };
  return { fields: [summary, ...(await shownData({ input, said }, words))], count, confirm_word: count ? String(count) : words.t('base.assistant.card.confirmWord') };
}

async function normal({ input, said }: Sent, sentence: string, words: CardWords): Promise<Pick<AssistantCard, 'fields' | 'count' | 'confirm_word'>> {
  const lines = (await shownData({ input, said }, words)).map(lineOf);
  const value = [sentence, ...(lines.length ? ['', ...lines] : [])].join('\n');
  return { fields: [{ name: 'summary', label: '', kind: 'text', value }], count: null, confirm_word: '' };
}

/** The card: `summary` in one line and, below, the lines of what is sent, in the words of its operation; a dangerous
 *  one, with what the person types to confirm it. */
export async function writeCard({ operation, app, app_name, ...sent }: CardOf, summary: string, words: CardWords): Promise<AssistantCard> {
  const sentence = summary.replace(/\s+/g, ' ').trim();
  return {
    operation,
    app,
    app_name,
    action: operation.split('.').at(-1) ?? '',
    risk: words.risk,
    blocked: false,
    ...(await (words.risk === 'normal' ? normal : dangerous)(sent, sentence, words)),
  };
}
