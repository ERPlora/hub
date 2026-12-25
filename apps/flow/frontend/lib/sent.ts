// A value «Try it» says a step would send, in words (WORKBOOK FLOW-F13): a yes or a no as Yes or No, one of a closed list
// by its name («High», never «high»), a figure in the language's decimal mark, a day as it is read, and each value of a
// list by its own; the rest, as it is.
import { formatTimeOfDay } from '@erplora/ui/components';

import type { FieldOut } from '../operations/catalog';
import { choiceLabel, yesNoLabel } from './choices';
import { figureText, joined } from './figures';
import { isList, itemField, listValues } from './lists';
import { fieldMoment, type Moment, momentOf } from './moments';
import { formatDate, type Phrasing } from './phrasing';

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

export function sentText(value: unknown, of: SentOf, p: Phrasing): string {
  const { operation, field } = of;
  if (typeof value === 'boolean') return yesNoLabel(value, p);
  const item = field?.item;
  if (field && item && isList(field) && Array.isArray(value)) {
    return joined(listValues(value, item).map((one) => sentText(one, { operation, field: itemField(field, item) }, p)));
  }
  if (field?.choices.includes(String(value))) return choiceLabel({ action: operation, field: field.name }, String(value), p);
  const moment = field && momentOf(field.type);
  if (moment && typeof value === 'string' && fieldMoment(moment, value)) return momentText(moment, value, p);
  return typeof value === 'object' && value !== null ? JSON.stringify(value) : figureText(value, p.locale);
}
