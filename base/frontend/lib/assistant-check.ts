// What the server knows against a write before its card: its data do not fit, or the check its app declares refuses them
// (a time the business is closed, a check only a manager voids). Asked first, nobody confirms what could never be done.
import type { LiveClient } from '@erplora/ui/sdk';

/** What the model hears beside the error of a write the server refused: after one, it tended to plan the write anew and
 *  drop data it had taken from an attached file. */
export const WRITE_REFUSED =
  'This write did nothing. To send it again, change only what the error names and keep the rest of its input as it was: what the person said or attached still holds.';

const approvedAs = (operation: string) =>
  `The person may do this with a manager's approval: tell them in one sentence that a manager will have to approve it and, in the same turn, send the same input with \`${operation}\`, whose card asks for that approval.`;

/** Why a write is not put to the person: what the model hears, and whether it is because they may not do it. */
export interface RefusedFirst {
  answer: { error: { code: string; message: string; fields?: Record<string, string> }; card_shown: false; note?: string };
  notAllowed: boolean;
}

function noteOf(outcome: 'error' | 'refused', approved: string | null): string | undefined {
  if (approved) return approvedAs(approved);
  return outcome === 'error' ? WRITE_REFUSED : undefined;
}

/** Why `operation` would refuse `input`; nothing when nothing is known against it, or when it cannot be asked: the
 *  write itself answers then. */
export async function refusalOf(client: LiveClient, operation: string, input: Record<string, unknown>): Promise<RefusedFirst | undefined> {
  const { refused } = await client.api.call('base.operation.check', { operation, input }).catch(() => ({ refused: null }));
  if (!refused) return undefined;
  const { outcome, code, message, fields, approved_as } = refused;
  const note = noteOf(outcome, approved_as);
  const answer = { error: { code, message, ...(fields ? { fields } : {}) }, card_shown: false as const, ...(note ? { note } : {}) };
  return { answer, notAllowed: outcome === 'refused' && !approved_as };
}
