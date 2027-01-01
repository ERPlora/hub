// A record an action takes two ways: by its id (`project_id`, `id`) or by the words a person says it by (`project`: its
// code or its name; `task`: its number or its title). The catalog names, beside the words, the datum that takes the same
// record by its id (`by_id`). Neither takes what the other does, so a step, and what an «Ask the agent» step fixes,
// offer and paint the record once, by its words, and keep its value under the one that takes it: a datum of the
// automation inserted alone that is an id, under the id; anything else, under the words (WORKBOOK FLOW-F11, FLOW-F37).
import type { ItemOut } from '../../../../frontend/generated/operation-types/flow';
import { onlyData } from './lists';
import { isId } from './paths';

/** What of a datum an action asks for (the catalog's `FieldOut`) tells the two ways apart. */
interface Datum {
  name: string;
  required: boolean;
  by_id?: string | null;
  type: string;
  item?: ItemOut | null;
}

/** `{words: id}` of the records `fields` takes two ways. */
function twins(fields: readonly Datum[]): Map<string, string> {
  return new Map(fields.flatMap((field): [string, string][] => (field.by_id ? [[field.name, field.by_id]] : [])));
}

/** What «Fix a datum» offers: each datum without a value that can be filled in, a record taken two ways once, by its
 *  words. */
export function unsetFields<F extends Datum>(fields: readonly F[], params: Readonly<Record<string, unknown>>): F[] {
  const pairs = twins(fields);
  const ids = new Set(pairs.values());
  return fields.filter((field) => {
    const id = pairs.get(field.name);
    return !onlyData(field) && !ids.has(field.name) && !(field.name in params) && !(id && id in params);
  });
}

/** What «Add information» offers: the optional ones of those. */
export function offeredFields<F extends Datum>(fields: readonly F[], params: Readonly<Record<string, unknown>>): F[] {
  return unsetFields(fields, params).filter((field) => !field.required);
}

/** The datum whose words paint `name`: those of the record for its id, else its own. */
export function entryName(fields: readonly Datum[], name: string): string {
  return [...twins(fields)].find(([, id]) => id === name)?.[0] ?? name;
}

/** `params` with `value` for the datum `name`: a record taken two ways, under the one that takes `value`. */
export function paramsWith(fields: readonly Datum[], params: Readonly<Record<string, unknown>>, { name, value }: { name: string; value: unknown }): Record<string, unknown> {
  const pair = [...twins(fields)].find(([words, id]) => name === words || name === id);
  if (!pair) return { ...params, [name]: value };
  const [words, id] = pair;
  const next = { ...params };
  delete next[words];
  delete next[id];
  const values = Array.isArray(value) ? value : [value];
  next[values.length && values.every(isId) ? id : words] = value;
  return next;
}
