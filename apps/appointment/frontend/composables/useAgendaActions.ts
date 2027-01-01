// `useAgendaActions`: what the agenda's row actions do (WORKBOOK «Agenda»; APPOINTMENT-F03 to F11, F17).
// Confirm, Start, Complete and No-show run at once (the server judges the state); Cancel and Delete ask
// first (their dialogs read `target`); History opens the history; Edit hands the row to the page's panel;
// Charge («Go to the check» while it is open) opens the appointment's check in the till
// (`appointment.appointment.charge`, one per appointment) and goes to Sell, which shows it
// (`/sale/pos?order=<id>`). A drag and a stretch are `useAgendaMove`'s. What was done is said in a toast that leaves by itself; every refusal is told on the
// page (`notice`), never swallowed; the agenda itself changes through its live lists.
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { type Ref, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { changedText } from '../lib/states';
import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';
import { type AgendaMove, useAgendaMove } from './useAgendaMove';
import { useT } from './useT';

export interface AgendaActions extends AgendaMove {
  /** Why the last action was refused, until it is closed or something else is done. */
  notice: Ref<string | null>;
  target: Ref<AppointmentRow | null>;
  cancelOpen: Ref<boolean>;
  deleteOpen: Ref<boolean>;
  historyOpen: Ref<boolean>;
  deleting: ReturnType<typeof useCommand<'appointment.appointment.delete'>>;
  /** Says what was done, in place of the refusal on the page, if there is one. */
  done(text: string): void;
  /** Says whose appointment changed and its new state: on a phone the list folds «Status» away. */
  changed(row: AppointmentRow): void;
  run(action: string, row: AppointmentRow): Promise<void>;
  confirmDelete(): Promise<void>;
}

const AT_ONCE = {
  confirm: 'appointment.appointment.confirm',
  start: 'appointment.appointment.start',
  complete: 'appointment.appointment.complete',
  no_show: 'appointment.appointment.mark_no_show',
} as const;

export function useAgendaActions(options: { onEdit: (row: AppointmentRow) => void }): AgendaActions {
  const t = useT();
  const router = useRouter();
  const notice = ref<string | null>(null);
  const target = shallowRef<AppointmentRow | null>(null);
  const cancelOpen = ref(false);
  const deleteOpen = ref(false);
  const historyOpen = ref(false);

  const commands = {
    confirm: useCommand(AT_ONCE.confirm),
    start: useCommand(AT_ONCE.start),
    complete: useCommand(AT_ONCE.complete),
    no_show: useCommand(AT_ONCE.no_show),
  };
  const charge = useCommand('appointment.appointment.charge');
  const deleting = useCommand('appointment.appointment.delete');

  const refused = (error: unknown): void => {
    notice.value = (error as ApiError)?.message ?? t('appointment.actions.error');
  };

  function done(text: string): void {
    notice.value = null;
    toastSuccess(text, { id: 'appointment-agenda-outcome' });
  }

  function changed(row: AppointmentRow): void {
    done(changedText(row, t));
  }

  async function run(action: string, row: AppointmentRow): Promise<void> {
    notice.value = null;
    target.value = row;
    if (action in commands) {
      try {
        changed(await commands[action as keyof typeof commands].run({ id: row.id }));
      } catch (error) {
        refused(error);
      }
      return;
    }
    if (action === 'cancel') cancelOpen.value = true;
    else if (action === 'delete') {
      deleting.error.value = null;
      deleteOpen.value = true;
    } else if (action === 'history') historyOpen.value = true;
    else if (action === 'edit') options.onEdit(row);
    else if (action === 'charge') {
      try {
        const opened = await charge.run({ id: row.id });
        await router.push({ path: '/sale/pos', query: { order: opened.order_id } });
      } catch (error) {
        refused(error);
      }
    }
  }

  async function confirmDelete(): Promise<void> {
    if (!target.value) return;
    try {
      await deleting.run({ id: target.value.id });
    } catch {
      return; // The dialog says why.
    }
    deleteOpen.value = false;
  }

  const moving = useAgendaMove({ notice, done, refused });
  return { ...moving, notice, target, cancelOpen, deleteOpen, historyOpen, deleting, done, changed, run, confirmDelete };
}
