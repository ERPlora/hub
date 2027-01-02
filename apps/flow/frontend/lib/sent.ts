// A value «Try it» says a step would send, in words (WORKBOOK FLOW-F13): a yes or a no as Yes or No, one of a closed list
// by its name («High», never «high»), a figure in the language's decimal mark, a day as it is read, each value of a
// list by its own and each part of a datum with parts by the word of its datum; never as code. The rest, as it is.
import { formatTimeOfDay } from '@erplora/ui/components';

import type { FieldOut } from '../../../../frontend/generated/operation-types/flow';
import { choiceLabel, yesNoLabel } from './choices';
import { figureText, joined } from './figures';
import { isList, itemField, listValues } from './lists';
import { fieldMoment, type Moment, momentOf } from './moments';
import { fieldLabel, formatDate, type Phrasing } from './phrasing';
import { isRecordId } from './recordId';

/** Whose value it is: the datum `field` of the action `operation`, when the catalog has it. */
export interface SentOf {
  operation: string;
  field?: FieldOut;
}

function momentText(moment: Moment, value: string, p: Phrasing): string {
  if (moment === 'time') return formatTimeOfDay(value, p.locale);
  if (moment === 'date-time') return formatDate(value, p.locale, p.timeZone);
  return new Intl.DateTimeFormat(p.locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(value));
}

const isEmpty = (value: unknown): boolean => value === null || value === undefined || value === '' || isRecordId(value);

/** A part said inside another: between brackets when it has parts of its own. */
function inner(value: unknown, operation: string, p: Phrasing): string {
  const text = sentText(value, { operation }, p);
  return typeof value === 'object' && /[·;]/.test(text) ? `(${text})` : text;
}

/** A datum with parts, in words: a list, each of its values; any other, each part by the word of its datum and its
 *  value, what is empty or a record's reference left out. */
function partsText(value: object, operation: string, p: Phrasing): string {
  if (Array.isArray(value)) {
    const items = value.filter((one) => !isEmpty(one)).map((one) => sentText(one, { operation }, p));
    return items.some((text) => text.includes(' · ')) ? items.join('; ') : joined(items);
  }
  return Object.entries(value)
    .filter(([, part]) => !isEmpty(part))
    .map(([name, part]) => `${fieldLabel(name, p, operation)}: ${inner(part, operation, p)}`)
    .join(' · ');
}

/** `value` as the datum `field` of `operation` is chosen: each value of a list, one of a closed list by its words, a day
 *  as it is read; `undefined` when the field says nothing of it. */
function asChosen(value: unknown, { operation, field }: Required<SentOf>, p: Phrasing): string | undefined {
  const item = field.item;
  if (item && isList(field) && Array.isArray(value)) {
    return joined(listValues(value, item).map((one) => sentText(one, { operation, field: itemField(field, item) }, p)));
  }
  if (field.choices.includes(String(value))) return choiceLabel({ action: operation, field: field.name }, String(value), p);
  const moment = momentOf(field.type);
  return moment && typeof value === 'string' && fieldMoment(moment, value) ? momentText(moment, value, p) : undefined;
}

export function sentText(value: unknown, of: SentOf, p: Phrasing): string {
  const { operation, field } = of;
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return yesNoLabel(value, p);
  const chosen = field && asChosen(value, { operation, field }, p);
  if (chosen !== undefined) return chosen;
  return typeof value === 'object' ? partsText(value, operation, p) : figureText(value, p.locale);
}
