// What the card of a write says its data with: the words of the operation, as the server takes them from its schema, and
// the reads of the API, as the person, that name the records it touches.
import type { AssistantCard, Money } from '@erplora/ui/components';
import { isQueryRoute, type LiveClient } from '@erplora/ui/sdk';

import { OPERATION_ROUTES } from '../../../frontend/generated/operation-routes';
import type { DatumWords, OperationWordsOut } from '../../../frontend/generated/operation-types/base';
import type { Translate } from './translate';
import { businessNow } from './zone';

type Data = Record<string, unknown>;

export interface CardWords {
  /** The write the card is of. */
  operation: string;
  /** `high`, a dangerous write: the person types to confirm it. */
  risk: AssistantCard['risk'];
  t: Translate;
  fields: Record<string, DatumWords>;
  /** The clock and the currency of the business; none while it is not known. */
  zone: string | undefined;
  money: Money | undefined;
  /** What the read `operation` answers; nothing when it fails or the API has no such read. */
  read: (operation: string, input: Data) => Promise<Data | undefined>;
}

/** What `base.operation.words` answers that a card is drawn with. */
type Told = Pick<OperationWordsOut, 'risk' | 'fields'> & { money?: Money };

/** A write to draw the card of, with the words of its operation when they were already asked for. */
export interface WordsOf {
  operation: string;
  words?: Promise<Told | undefined>;
}

/** The words of `operation` in the language of the person, with the business's currency as the Hub says it: the tab
 *  may not know the business yet when the first card comes. With none at hand, its data go by their own names, its
 *  amounts in the currency the tab knows, and it is taken as dangerous. */
export async function cardWords(client: LiveClient, { operation, words }: WordsOf, t: Translate): Promise<CardWords> {
  const fallback: Told = { risk: 'high', fields: {} };
  const told = (await words) ?? (await client.api.call('base.operation.words', { operation }).catch(() => fallback));
  const business = businessNow(client);
  const money = told.money ?? (business && { currency: business.currency, decimals: business.currency_decimals });
  return { operation, risk: told.risk, t, fields: told.fields, zone: business?.timezone, money, read: readOnce(client) };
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

/** Where a datum is said: the words of its write, the path of the datum and the data of its own object. */
export type DatumAt = Pick<CardWords, 'operation' | 'read'> & { path: string; beside: Data };

/** The name of the record `value` says, as the server reads it for the person with the read the datum's mark names,
 *  whether that read has a route or not; nothing when it cannot be read. */
export async function recordName(value: string, refers: NonNullable<DatumWords['refers']>, { operation, path, beside, read }: DatumAt): Promise<string | undefined> {
  const within = refers.within.filter((name) => beside[name] !== undefined && beside[name] !== null && beside[name] !== '');
  const asked = { operation, datum: path, value, beside: JSON.stringify(Object.fromEntries(within.map((name) => [name, beside[name]]))) };
  const name = (await read('base.operation.name', asked))?.name;
  return typeof name === 'string' && name.trim() !== '' ? name : undefined;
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
