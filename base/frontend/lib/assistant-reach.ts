// What the role of the person reaches, as the assistant of the browser hears it: whom it serves and the writes of the apps
// on that their role does not let them run, by who can (BASE-F100). The index lists every operation, whatever the person
// may do, so without it the model asked to confirm a card the API then refused.
import type { LiveClient } from '@erplora/ui/sdk';

/** What the model hears of a write the person's role does not let them run: it shows no card. */
export const ROLE_DENIED = {
  code: 'base.assistant_role_denied',
  message:
    "This person's role does not let them run this write, and no approval lifts it: nothing was done and no card was shown. Say so in one sentence and who can, as the instructions say, and do not try it again.",
};

export function roleReach() {
  let denied = new Set<string>();
  return {
    /** The lines on the person's role for the instructions, read each turn: their role may change between two. */
    async told(client: LiveClient): Promise<string> {
      try {
        const reach = await client.api.call('base.operation.reach', {});
        denied = new Set(reach.denied);
        return reach.told;
      } catch {
        // The API still refuses what their role does not let them do, after the card; the next message reads again.
        denied = new Set();
        return '';
      }
    },
    /** Whether the write `operation` is one the last read named as out of their role. */
    denies: (operation: string): boolean => denied.has(operation),
  };
}
