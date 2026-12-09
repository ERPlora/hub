// What the tests of the bill and the receipt at the main till share (PRINTING-F26): a session with Printing on and the
// right to print, Printing's answer for this device and its refusal.
import type { SessionMe } from '@erplora/ui/shell';

import { MANAGER } from './mount-sale';

/** Printing's query for whether this device prints the bill and the receipt. */
export const RECEIPTS_HERE = 'printing.device.can_print_receipts';

/** `session` with Printing on in the business and the right to print. */
export function withPrinting(session: SessionMe = MANAGER): SessionMe {
  return { ...session, apps: [...session.apps, { label: 'printing', state: 'on' }], permissions: [...session.permissions, 'printing.print'] };
}

/** What Printing says when it refuses the bill or the receipt on a device that is not the main till. */
export const AT_THE_MAIN_TILL = 'The bill and the receipt are printed at the main till: this device has no receipt printer of its own.';

/** That refusal, as the server answers it. */
export const REFUSED_HERE = { error: { code: 'printing.main_device_only', message: AT_THE_MAIN_TILL } };
