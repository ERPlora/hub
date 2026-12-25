// Which reasons of a refused save a change corrects. The editor knows the datum that changed and whose it is, so two
// steps refused with the same words («Choose what this step does.») are told apart.
import { fieldErrors, type FlowDocument } from './document';

/** What `doc` holds at `path` (`steps`, `0`, `params`, `title`), as text to compare. */
function heldAt(doc: FlowDocument, path: readonly string[]): string {
  const held = path.reduce<unknown>((value, key) => (value as Record<string, unknown> | null | undefined)?.[key], doc);
  return JSON.stringify(held) ?? '';
}

/** The keys of a refusal, as the server names them, about what differs in the automation between `before` and `after`.
 *  What it says of the whole list of steps stays: a change inside one of them does not correct it. */
export function correctedReasons(keys: readonly string[], before: FlowDocument, after: FlowDocument): string[] {
  return keys.filter((key) => {
    const path = Object.keys(fieldErrors({ [key]: '' }))[0].split('.');
    return key !== 'steps' && heldAt(before, path) !== heldAt(after, path);
  });
}
