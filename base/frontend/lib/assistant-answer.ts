// What an operation answered, as the assistant's model is told it when it works from the browser: it repeats what it reads,
// so an amount comes in its currency, a moment on the clock of the business and a day with its name.
import { formatMoney, type Money } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';

import type { OperationWordsOut } from '../../../frontend/generated/operation-types/base';
import { currencyOf } from './assistant-card-words';
import { weekdayTold, withDay } from './assistant-days';
import { momentOf } from './assistant-moments';

/** What an answer is told with: which of its numbers are amounts or days, and the currency of the business. */
export interface AnswerWords {
  answer: OperationWordsOut['answer'];
  money: Money;
}

/** Where a value is told: the marks of the answer, and the clock and the currency it is in. */
interface Place {
  marks: OperationWordsOut['answer'];
  zone: string | undefined;
  money: Money | undefined;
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
  const { marks, zone, money } = at;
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
  const at = { marks: words?.answer ?? {}, zone: business?.timezone, money: words?.money };
  return { result: told(result, '', at), ...(words ? {} : { note: AMOUNTS_IN_CENTS }) };
}

/** The words of the answer of an operation, asked once for each; nothing while the server does not say them. */
export function answerWords(): (client: LiveClient, operation: string) => Promise<AnswerWords | undefined> {
  const known = new Map<string, AnswerWords>();
  return async (client, operation) => {
    const words = known.get(operation) ?? (await client.api.call('base.operation.words', { operation }).catch(() => undefined));
    if (words) known.set(operation, words);
    return words;
  };
}
