// The reasons of a save: the ones said before sending it, and which reasons of a refused save a change corrects. The
// editor knows the datum that changed and whose it is, so two steps refused with the same words («Choose what this step
// does.») are told apart.
import { twoWaysText } from '@erplora/ui/components';
import { ApiError } from '@erplora/ui/sdk';

import type { Condition } from '../operations/document';
import { conditionRows, fieldErrors, type FlowDocument } from './document';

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

/** What is said under a condition one of whose figures reads two ways; `''` when none does. A text to look for
 *  («contains») is no figure. */
function twoWaysIn(condition: Condition | undefined, locale: string): string {
  const values = conditionRows(condition).flatMap(({ op, value }) => (op === 'contains' ? [] : [value].flat()));
  return values.map((value) => (typeof value === 'string' ? twoWaysText(value, locale) : '')).find(Boolean) ?? '';
}

/** A figure of a condition that reads two ways («1.000»: a thousand or one) is never saved as either: the save is
 *  refused as the server refuses one, with both readings under that condition (FLOW-F10). */
export function refuseTwoWays(doc: FlowDocument, p: { locale: string; t: (key: string) => string }): void {
  const said: Record<string, string> = {};
  const look = (key: string, condition: Condition | undefined): void => {
    const text = twoWaysIn(condition, p.locale);
    if (text) said[key] = text;
  };
  if (doc.trigger.kind === 'event') look('trigger.filter', doc.trigger.filter);
  doc.steps.forEach((step, index) => {
    if (step.kind === 'condition') look(`steps.${index}.when`, step.when);
    look(`steps.${index}.run_if`, (step as { run_if?: Condition }).run_if);
  });
  if (Object.keys(said).length) throw new ApiError(422, 'validation_error', p.t('flow.editor.checkMarked'), said);
}
