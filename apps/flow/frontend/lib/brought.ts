// What an automation reads of the event that starts it (`input.…`) and the last such event did not bring (WORKBOOK
// FLOW-F10, F11). The example of one event does not say all that event may bring («a booking changes» brings only what
// changed), so the editor marks these data and never refuses them.
import { type FlowDocument, valueToParts } from './document';
import { isPath } from './paths';

type Sample = Record<string, unknown> | null | undefined;

/** The data of the event that `value` reads: a datum alone, one inside a text, and those inside a list, an object or
 *  the keys of a condition, each once. */
function eventData(value: unknown, found: Set<string>): Set<string> {
  if (typeof value === 'string') {
    for (const part of valueToParts(value)) if (part.kind === 'field' && isPath(part.path) && part.path.startsWith('input.')) found.add(part.path);
  } else if (Array.isArray(value)) {
    value.forEach((one) => eventData(one, found));
  } else if (value !== null && typeof value === 'object') {
    for (const [key, inner] of Object.entries(value)) eventData(inner, eventData(key, found));
  }
  return found;
}

/** Whether an event that brought `sample` brings `path`: only a name missing where the event brought its data is known
 *  not to come; what goes inside a datum that came empty may come another time. */
function brings(sample: Record<string, unknown>, path: string): boolean {
  let held: unknown = sample;
  for (const key of path.split('.').slice(1)) {
    if (held === null || typeof held !== 'object' || Array.isArray(held)) return true;
    if (!Object.hasOwn(held, key)) return false;
    held = (held as Record<string, unknown>)[key];
  }
  return true;
}

/** The data of the event that `value` reads and `sample`, the last one, did not bring; none without a sample. */
export function notBrought(value: unknown, sample: Sample): string[] {
  if (!sample) return [];
  return [...eventData(value, new Set())].filter((path) => !brings(sample, path));
}

/** Where `doc` reads a datum `sample` did not bring: `trigger` for its «Only when…», and each step by its id. */
export function placesNotBrought(doc: FlowDocument, sample: Sample): string[] {
  const trigger = doc.trigger.kind === 'event' && notBrought(doc.trigger.filter, sample).length ? ['trigger'] : [];
  return [...trigger, ...doc.steps.filter((step) => notBrought(step, sample).length).map((step) => step.id)];
}
