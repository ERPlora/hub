// The confirmation the tips screens ask for, answered by one spy each test sets: a test file registers it with one
// hoisted `vi.mock` line and resets it before each test.
import { vi } from 'vitest';

import { componentsConfirmingWith } from '../../../../base/frontend/__tests__/confirm';

export const confirm = vi.fn();

export function componentsConfirming(original: () => Promise<unknown>) {
  return componentsConfirmingWith(original, confirm);
}
