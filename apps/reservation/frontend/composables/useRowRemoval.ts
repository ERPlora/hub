// «Remove» on a row of Availability's time slots or blocked dates: the row action for whoever may change the list, the
// row waiting in its ConfirmDialog (`going`) and the removal once confirmed, whose refusal is said in a toast.
import type { DataTableAction } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastError, useSession } from '@erplora/ui/shell';
import { computed, shallowRef } from 'vue';

import { useT } from './useT';

type RemoveOp = 'reservation.time_slot.delete' | 'reservation.blocked_date.delete';

export function useRowRemoval<Row extends { id: string }>(op: RemoveOp, permission: string) {
  const session = useSession();
  const t = useT();
  const allowed = computed(() => session.can(permission));
  const actions = computed<DataTableAction<Row>[]>(() =>
    allowed.value ? [{ id: 'remove', label: t('reservation.availability.remove'), icon: 'trash-outline', color: 'danger' }] : [],
  );
  const command = useCommand(op);
  const going = shallowRef<Row | null>(null);

  async function confirm(): Promise<void> {
    const row = going.value;
    if (!row) return;
    try {
      await command.run({ id: row.id });
    } catch (caught) {
      toastError((caught as Error)?.message || t('reservation.availability.removeFailed'));
    } finally {
      going.value = null;
    }
  }

  return { allowed, actions, going, confirm, pending: command.pending };
}
