// What an operation answered, as the assistant's model is told it when it works from the browser: it repeats what it reads,
// so an amount comes in its currency, a moment on the clock of the business, a day with its name and a value of a closed
// list by the name its screens give it, in place of its code. A name it gives back so is sent as its code.
import { formatMoney, type Money } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';

import type { DatumWords, OperationWordsOut } from '../../../frontend/generated/operation-types/base';
import { currencyOf } from './assistant-card-words';
import { weekdayTold, withDay } from './assistant-days';
import { momentOf } from './assistant-moments';

/** What an answer is told with: which of its numbers are amounts or days, the names of its codes and the currency of
 *  the business; and the words of what the operation takes, whose names go back as their codes. */
export interface AnswerWords {
  answer: OperationWordsOut['answer'];
  names?: OperationWordsOut['names'];
  fields?: OperationWordsOut['fields'];
  money: Money;
}

/** Where a value is told: the marks and the names of the answer, and the clock and the currency it is in. */
interface Place {
  marks: OperationWordsOut['answer'];
  names: OperationWordsOut['names'];
  zone: string | undefined;
  money: Money | undefined;
}

/** `path` and, for each of its keys, the same path with that key as one of the open keys of its object:
 *  `scopes.sale` is also `scopes{}`, and `events.data.total.kind`, `events.data{}.kind`. */
function pathsOf(path: string): string[] {
  const keys = path.split('.');
  return [path, ...keys.slice(1).map((_, at) => [`${keys.slice(0, at + 1).join('.')}{}`, ...keys.slice(at + 2)].join('.'))];
}

/** The name of the code `value` at `path`, or under the open keys of an object on its way; none without one. */
function nameOf(value: string | number, path: string, names: Place['names']): string | undefined {
  const found = pathsOf(path).find((at) => Object.hasOwn(names, at));
  return found !== undefined && Object.hasOwn(names[found], value) ? names[found][value] : undefined;
}

/** What goes beside an answer whose amounts could not be told in their currency. */
export const AMOUNTS_IN_CENTS = 'The amounts of this answer are in minor units (cents): 2500 is 25.00.';

/** The currency of the amounts of `object`: the one it names, else `outer`. */
function moneyIn(object: Record<string, unknown>, outer: Money | undefined): Money | undefined {
  const { currency } = object;
  return (typeof currency === 'string' && currency && currencyOf(currency.toUpperCase())) || outer;
}

function numberTold(value: number, mark: OperationWordsOut['answer'][string] | undefined, money: Money | undefined): string | number {
  if (!mark) return value;
  if (mark !== 'money') return weekdayTold(value, mark);
  return money ? formatMoney(value, document.documentElement.lang || 'en', money) : value;
}

/** `value`, found at `path` of the answer: a list is at the path of its items. */
function told(value: unknown, path: string, at: Place): unknown {
  const { marks, names, zone, money } = at;
  const name = typeof value === 'string' || typeof value === 'number' ? nameOf(value, path, names) : undefined;
  if (name !== undefined) return name;
  if (typeof value === 'string') return withDay(momentOf(value, zone));
  if (typeof value === 'number') return numberTold(value, Object.hasOwn(marks, path) ? marks[path] : undefined, money);
  if (Array.isArray(value)) return value.map((item) => told(item, path, at));
  if (typeof value !== 'object' || value === null) return value;
  const object = value as Record<string, unknown>;
  const inner = { ...at, money: moneyIn(object, money) };
  return Object.fromEntries(Object.entries(object).map(([key, item]) => [key, told(item, path ? `${path}.${key}` : key, inner)]));
}

/** `result` as the model is told it, on the clock of the business; without `words`, a note says its amounts are in cents. */
export function answerTold(result: unknown, words: AnswerWords | undefined, business: { timezone: string } | undefined): { result: unknown; note?: string } {
  const at = { marks: words?.answer ?? {}, names: words?.names ?? {}, zone: business?.timezone, money: words?.money };
  return { result: told(result, '', at), ...(words ? {} : { note: AMOUNTS_IN_CENTS }) };
}

/** `value`, what the model sends, with each name of an option of a datum its words name (`fields`) as its code, at any
 *  depth; any other value as it is. */
export function withCodes<T>(value: T, fields: Record<string, DatumWords> | undefined): T;
export function withCodes(value: unknown, fields: Record<string, DatumWords> | undefined): unknown {
  if (!fields || typeof value !== 'object' || value === null) return value;
  if (Array.isArray(value)) return value.map((item) => withCodes<unknown>(item, fields));
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, Object.hasOwn(fields, key) ? coded(item, fields[key]) : item]));
}

/** A datum by its words: a name of one of its options as that option's code, and an object or a list by its data. */
function coded(value: unknown, words: DatumWords): unknown {
  if (Array.isArray(value)) return value.map((item) => coded(item, words));
  if (typeof value !== 'string') return withCodes(value, words.fields);
  if (Object.hasOwn(words.options, value)) return value;
  const said = value.trim().toLocaleLowerCase();
  return Object.entries(words.options).find(([, name]) => name.toLocaleLowerCase() === said)?.[0] ?? value;
}

/** The words of the answer of an operation, asked once for each; nothing while the server does not say them. */
export function answerWords(): (client: LiveClient, operation: string) => Promise<OperationWordsOut | undefined> {
  const known = new Map<string, OperationWordsOut>();
  return async (client, operation) => {
    const words = known.get(operation) ?? (await client.api.call('base.operation.words', { operation }).catch(() => undefined));
    if (words) known.set(operation, words);
    return words;
  };
}
