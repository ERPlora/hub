// What an operation answered, as the assistant's model is told it when it works from the browser: it repeats what it reads,
// so an amount comes in its currency, a moment on the clock of the business and a day with its name.
import { formatMoney, type Money } from '@erplora/ui/components';
import type { LiveClient } from '@erplora/ui/sdk';

import type { AnswerMarks } from '../operations/catalog';
import { currencyOf } from './assistant-card-words';
import { weekdayTold, withDay } from './assistant-days';
import { momentOf } from './assistant-moments';

/** The clock and the currency of the business; none while it is not known. */
interface Business {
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

function numberTold(value: number, mark: AnswerMarks[string] | undefined, money: Money | undefined): string | number {
  if (!mark) return value;
  if (mark !== 'money') return weekdayTold(value, mark);
  return money ? formatMoney(value, document.documentElement.lang || 'en', money) : value;
}

/** `value`, found at `path` of the answer: a list is at the path of its items. */
function told(value: unknown, path: string, at: Business & { marks: AnswerMarks }): unknown {
  const { marks, zone, money } = at;
  if (typeof value === 'string') return withDay(momentOf(value, zone));
  if (typeof value === 'number') return numberTold(value, Object.hasOwn(marks, path) ? marks[path] : undefined, money);
  if (Array.isArray(value)) return value.map((item) => told(item, path, at));
  if (typeof value !== 'object' || value === null) return value;
  const object = value as Record<string, unknown>;
  const inner = { ...at, money: moneyIn(object, money) };
  return Object.fromEntries(Object.entries(object).map(([key, item]) => [key, told(item, path ? `${path}.${key}` : key, inner)]));
}

/** `result` as the model is told it; `marks` say which of its numbers are amounts or days. With an amount it cannot tell
 *  in its currency, a note says the unit. */
export function answerTold(result: unknown, marks: AnswerMarks | undefined, business: Business): { result: unknown; note?: string } {
  const unknown = !marks || (!business.money && Object.values(marks).includes('money'));
  return { result: told(result, '', { ...business, marks: marks ?? {} }), ...(unknown ? { note: AMOUNTS_IN_CENTS } : {}) };
}

/** Where the amounts and the days of the answer of an operation are, asked once for each; nothing while the server does
 *  not say it. */
export function answerMarks(): (client: LiveClient, operation: string) => Promise<AnswerMarks | undefined> {
  const known = new Map<string, AnswerMarks>();
  return async (client, operation) => {
    const marks = known.get(operation) ?? (await client.api.call('base.operation.words', { operation }).catch(() => undefined))?.answer;
    if (marks) known.set(operation, marks);
    return marks;
  };
}
