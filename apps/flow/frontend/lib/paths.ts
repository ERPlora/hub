// The path of a datum of an automation, as a value holds it alone: what the event brings (`input.total`) or what a step
// before left (`steps.s1.id`). Nothing else is imported here, so the browser tests can read it in Node.
const PATH_RE = /^(input|steps)(\.[A-Za-z_][A-Za-z0-9_]*)+$/;

export function isPath(text: unknown): boolean {
  return typeof text === 'string' && PATH_RE.test(text);
}

/** Whether `value` is a datum of the automation that is an id: the last part of its path is `id`, `ids` or ends in
 *  `_id` or `_ids`. */
export const isId = (value: unknown): boolean => isPath(value) && /(?:^|[._])ids?$/.test(value as string);
