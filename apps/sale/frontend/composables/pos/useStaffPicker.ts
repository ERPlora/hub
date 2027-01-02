// «Who serves» on the till: the picker opens for the check or for a line. What it picks for stays while it closes, so its
// content does not change as it slides away, and it stays in the page until Ionic has closed it (useWindowMount).
import { shallowRef } from 'vue';

import { useWindowMount } from '../../../../../base/frontend/lib/window-mount';
import type { OrderLineOut } from '../../../../../frontend/generated/operation-types/sale';

export type StaffTarget = { mode: 'check' } | { mode: 'line'; line: OrderLineOut };
export interface StaffChoice {
  id: string | null;
  name: string | null;
}

export function useStaffPicker(choose: (target: StaffTarget, choice: StaffChoice) => void) {
  const picking = shallowRef<StaffTarget | null>(null);
  const { open, mounted, dismissed } = useWindowMount();

  function pick(target: StaffTarget): void {
    picking.value = target;
    open.value = true;
  }

  function chosen(choice: StaffChoice): void {
    const target = open.value ? picking.value : null;
    open.value = false;
    if (target) choose(target, choice);
  }

  return { picking, open, mounted, dismissed, pick, chosen };
}
