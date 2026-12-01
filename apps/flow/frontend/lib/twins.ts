// A record an action takes two ways: by its id (`project_id`, `service_ids`) or by the words a person says it by
// (`project`: its code or its name; `services`). Neither takes what the other does, and the screen names both alike,
// so a step offers and paints the record once, by its words, and keeps its value under the one that takes it: a datum
// of the automation inserted alone that is an id, under the id; anything else, under the words (WORKBOOK FLOW-F11).
import { isPath } from './paths';

/** What of a datum an action asks for (the catalog's `FieldOut`) tells the two ways apart. */
interface Datum {
  name: string;
  required: boolean;
}

/** The datum that takes the same record as `field` by its id: `<name>_id`, or `<one>_ids` for a list `<one>s`. Two
 *  data the action requires are no alternative to each other. */
function idTwin(field: Datum, fields: readonly Datum[]): string | undefined {
  if (field.required) return undefined;
  const names = [`${field.name}_id`, ...(field.name.endsWith('s') ? [`${field.name.slice(0, -1)}_ids`] : [])];
  return fields.find((other) => !other.required && names.includes(other.name))?.name;
}

/** `{words: id}` of the records `fields` takes two ways. */
function twins(fields: readonly Datum[]): Map<string, string> {
  const found = new Map<string, string>();
  for (const field of fields) {
    const id = idTwin(field, fields);
    if (id) found.set(field.name, id);
  }
  return found;
}

/** What «Add information» offers: each optional datum without a value, a record taken two ways once, by its words. */
export function offeredFields<F extends Datum>(fields: readonly F[], params: Readonly<Record<string, unknown>>): F[] {
  const pairs = twins(fields);
  const ids = new Set(pairs.values());
  return fields.filter((field) => {
    const id = pairs.get(field.name);
    return !field.required && !ids.has(field.name) && !(field.name in params) && !(id && id in params);
  });
}

/** A datum of the automation that is an id: the last part of its path is `id`, `ids` or ends in `_id` or `_ids`. */
const AN_ID = /(?:^|[._])ids?$/;

/** `params` with `value` for the datum `name`: a record taken two ways, under the one that takes `value`. */
export function paramsWith(fields: readonly Datum[], params: Readonly<Record<string, unknown>>, { name, value }: { name: string; value: unknown }): Record<string, unknown> {
  const pair = [...twins(fields)].find(([words, id]) => name === words || name === id);
  if (!pair) return { ...params, [name]: value };
  const [words, id] = pair;
  const next = { ...params };
  delete next[words];
  delete next[id];
  next[isPath(value) && AN_ID.test(value as string) ? id : words] = value;
  return next;
}
