// The values of a datum that is a list (WORKBOOK FLOW-F11): what each one is as the person fills it in, and as the action
// takes it, a record in the datum that says it (`{ service: 'Cut' }`, `{ service_id: 'input.service_id' }`).
import type { FieldOut, ItemOut } from '../../../../frontend/generated/operation-types/flow';
import { isId } from './paths';

type Listed = Pick<FieldOut, 'type'> & Partial<Pick<FieldOut, 'item'>>;

/** Whether nobody can type it: it takes rows, or several data together, and only a datum of the automation fits. */
export const onlyData = ({ type, item }: Listed): boolean => type === 'object' || (item?.type === 'object' && !item.words);

/** Whether it is filled in with its values one by one. */
export const isList = (field: Listed): boolean => field.type === 'array' && !!field.item && !onlyData(field);

/** What a datum just added holds: nothing yet. */
export const blankOf = (field: Listed | undefined): unknown => (field && isList(field) ? [] : '');

const isBlank = (value: unknown): boolean => value === '' || value === null || value === undefined;

/** A record as it is filled in: its words or its id. */
function shown(value: unknown, { words, by_id: id }: ItemOut): unknown {
  if (!words || typeof value !== 'object' || value === null) return value;
  const record = value as Record<string, unknown>;
  return record[words] ?? record[id ?? ''] ?? value;
}

/** The values of `value` as they are filled in; one written before it was a list, the only one. */
export function listValues(value: unknown, item: ItemOut): unknown[] {
  if (isBlank(value)) return [];
  return (Array.isArray(value) ? value : [value]).map((one) => shown(one, item));
}

/** The list the action takes with `values`, those still empty left out. */
export function listOf(values: readonly unknown[], { words, by_id: id }: ItemOut): unknown[] {
  return values
    .filter((value) => !isBlank(value))
    .map((value) => (words && typeof value !== 'object' ? { [id && isId(value) ? id : words]: value } : value));
}

/** One value of the list `field`, as a datum of its own; a record is filled in with its words. */
export const itemField = (field: FieldOut, item: ItemOut): FieldOut => ({ ...field, type: item.words ? 'string' : item.type, choices: item.choices, required: false, by_id: null, item: null });
