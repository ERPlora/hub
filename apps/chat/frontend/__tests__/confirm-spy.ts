// What the chat's tests put in place of the confirmation: a spy each test answers. `vi.mock` is hoisted above a test's
// imports, so its factory reaches this module through a dynamic import:
//
//   vi.mock('@erplora/ui/components', async (importOriginal) => (await import('../__tests__/confirm-spy')).componentsWithConfirmSpy(importOriginal));
import { vi } from 'vitest';

import { componentsConfirmingWith } from '../../../../base/frontend/__tests__/confirm';

/** What `useConfirm().confirm` answers: each test says it. */
export const confirmSpy = vi.fn();

export function componentsWithConfirmSpy(importOriginal: () => Promise<unknown>) {
  return componentsConfirmingWith(importOriginal, confirmSpy);
}
