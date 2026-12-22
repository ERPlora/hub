// Which reasons of a refused save a change corrects. The editor knows the step and the datum that changed, so two steps
// refused with the same words («Choose what this step does.») are told apart.
import type { Step } from '../operations/document';
import { fieldErrors } from './document';

/** What `step` holds at `path` (`params.title`), as text to compare; the whole step without a path. */
function heldAt(step: Step | undefined, path: readonly string[]): string {
  const held = path.reduce<unknown>((value, key) => (value as Record<string, unknown> | null | undefined)?.[key], step);
  return JSON.stringify(held) ?? '';
}

/** The keys of a refusal, as the server names them, about what differs in step `index` between `before` and `after`. */
export function correctedReasons(keys: readonly string[], index: number, step: { before: Step | undefined; after: Step }): string[] {
  return keys.filter((key) => {
    const [list, place, ...path] = Object.keys(fieldErrors({ [key]: '' }))[0].split('.');
    return list === 'steps' && place === String(index) && heldAt(step.before, path) !== heldAt(step.after, path);
  });
}
