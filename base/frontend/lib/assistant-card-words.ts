// What the card of a write says its data with: the words of the operation, as the server takes them from its schema, and
// the reads of the API, as the person, that name the records it touches.
import type { AssistantCard, Money } from '@erplora/ui/components';
import { isQueryRoute, type LiveClient } from '@erplora/ui/sdk';

import { OPERATION_ROUTES } from '../../../frontend/generated/operation-routes';
import type { AnswerMarks, DatumWords } from '../operations/catalog';
import type { Translate } from './translate';
import { businessNow } from './zone';

type Data = Record<string, unknown>;

export interface CardWords {
  /** `high`, a dangerous write: the person types to confirm it. */
  risk: AssistantCard['risk'];
  t: Translate;
  fields: Record<string, DatumWords>;
  /** Which numbers of its answer are amounts or days; none while it is not known. */
  answer: AnswerMarks | undefined;
  /** The clock and the currency of the business; none while it is not known. */
  zone: string | undefined;
  money: Money | undefined;
  /** What the read `operation` answers; nothing when it fails or the API has no such read. */
  read: (operation: string, input: Data) => Promise<Data | undefined>;
}

/** The words of `operation` in the language of the person; with none at hand, its data go by their own names
 *  and it is taken as dangerous. */
export async function cardWords(client: LiveClient, operation: string, t: Translate): Promise<CardWords> {
  const unknown = { risk: 'high' as const, fields: {}, answer: undefined };
  const { risk, fields, answer } = await client.api.call('base.operation.words', { operation }).catch(() => unknown);
  return { risk, t, fields, answer, ...businessWords(client), read: readOnce(client) };
}

/** The clock and the currency of the business. */
export function businessWords(client: LiveClient): Pick<CardWords, 'zone' | 'money'> {
  const business = businessNow(client);
  const money = business?.currency ? { currency: business.currency, decimals: business.currency_decimals } : undefined;
  return { zone: business?.timezone, money };
}

/** Each record is asked for once, however many data of the card name it. */
function readOnce(client: LiveClient): CardWords['read'] {
  const api = client.api as unknown as { call: (operation: string, input: Data) => Promise<Data> };
  const asked = new Map<string, Promise<Data | undefined>>();
  return (operation, input) => {
    if (!Object.hasOwn(OPERATION_ROUTES, operation) || !isQueryRoute(OPERATION_ROUTES[operation])) return Promise.resolve(undefined);
    const key = JSON.stringify([operation, input]);
    const answer = asked.get(key) ?? api.call(operation, input).catch(() => undefined);
    asked.set(key, answer);
    return answer;
  };
}

/** The name of the record `value` says, or nothing when it cannot be read; `beside` are the data of its own object. */
export async function recordName(value: string, refers: NonNullable<DatumWords['refers']>, { beside, read }: Pick<CardWords, 'read'> & { beside: Data }): Promise<string | undefined> {
  const within = refers.within.filter((name) => beside[name] !== undefined && beside[name] !== null && beside[name] !== '');
  const answer = await read(refers.read, { ...Object.fromEntries(within.map((name) => [name, beside[name]])), [refers.param]: value });
  return refers.name.map((name) => answer?.[name]).find((name): name is string => typeof name === 'string' && name.trim() !== '');
}

/** The currency of the amounts of `input`: the one a datum of it names, else `money`; nothing when it cannot be known. */
export async function moneyOf(input: Data, { fields, money, read }: CardWords): Promise<Money | undefined> {
  const named = Object.keys(input).find((name) => Object.hasOwn(fields, name) && fields[name].currency && input[name]);
  const from = named === undefined ? null : fields[named].currency;
  if (named === undefined || !from) return money;
  const code = from.read ? (await read(from.read, { [from.param]: input[named] }))?.[from.code] : input[named];
  return typeof code === 'string' ? currencyOf(code.trim().toUpperCase()) : undefined;
}

/** The currency of the code `currency` with its decimals; nothing when the code is none. */
export function currencyOf(currency: string): Money | undefined {
  try {
    const { maximumFractionDigits } = new Intl.NumberFormat('en', { style: 'currency', currency, useGrouping: 'always' }).resolvedOptions();
    return { currency, decimals: maximumFractionDigits ?? 2 };
  } catch {
    return undefined;
  }
}
