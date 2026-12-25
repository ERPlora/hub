// `useAgendaActions`: what the agenda's row actions do (WORKBOOK «Agenda»; APPOINTMENT-F03 to F11, F17).
// Confirm, Start, Complete and No-show run at once (the server judges the state); Cancel and Delete ask
// first (their dialogs read `target`); History opens the history; Edit hands the row to the page's panel;
// Charge («Go to the check» while it is open) opens the appointment's check in the till
// (`appointment.appointment.charge`, one per appointment) and goes to Sell, which shows it
// (`/sale/pos?order=<id>`). A drag moves the appointment, a stretch changes its length; an overlap asks
// «Book anyway» first. What was done is said in a toast that leaves by itself; every refusal is told on the
// page (`notice`), never swallowed; the agenda itself changes through its live lists.
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { type Ref, ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { customerLabel } from '../lib/states';
import type { AppointmentRow } from '../operations/appointments';
import { useT } from './useT';

export interface Move {
  /** The new start, business wall clock (`2026-10-19T11:00`); `undefined` keeps it, so a stretch sends the length alone. */
  start?: string;
  /** The new professional; `undefined` keeps it, `null` is refused by the server (nobody). */
  staffId?: string | null;
  /** The new length in minutes; `undefined` keeps it. */
  durationMinutes?: number;
}

export interface AgendaActions {
  /** Why the last action was refused, until it is closed or something else is done. */
  notice: Ref<string | null>;
  target: Ref<AppointmentRow | null>;
  cancelOpen: Ref<boolean>;
  deleteOpen: Ref<boolean>;
  historyOpen: Ref<boolean>;
  overlap: Ref<string | null>;
  deleting: ReturnType<typeof useCommand<'appointment.appointment.delete'>>;
  /** Says what was done, in place of the refusal on the page, if there is one. */
  done(text: string): void;
  /** Says whose appointment changed and its new state: on a phone the list folds «Status» away. */
  changed(row: AppointmentRow): void;
  run(action: string, row: AppointmentRow): Promise<void>;
  move(row: AppointmentRow, move: Move): Promise<void>;
  confirmDelete(): Promise<void>;
  confirmOverlap(): Promise<void>;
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
  const overlap = ref<string | null>(null);
  let pendingMove: { row: AppointmentRow; move: Move } | null = null;

  const commands = {
    confirm: useCommand(AT_ONCE.confirm),
    start: useCommand(AT_ONCE.start),
    complete: useCommand(AT_ONCE.complete),
    no_show: useCommand(AT_ONCE.no_show),
  };
  const charge = useCommand('appointment.appointment.charge');
  const deleting = useCommand('appointment.appointment.delete');
  const reschedule = useCommand('appointment.appointment.reschedule');

  const refused = (error: unknown): void => {
    notice.value = (error as ApiError)?.message ?? t('appointment.actions.error');
  };

  function done(text: string): void {
    notice.value = null;
    toastSuccess(text, { id: 'appointment-agenda-outcome' });
  }

  function changed(row: AppointmentRow): void {
    done(t('appointment.actions.changed', { customer: customerLabel(row, t), status: t(`appointment.status.${row.status}`) }));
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

  async function sendMove(row: AppointmentRow, move: Move, confirmOverlap: boolean): Promise<void> {
    try {
      await reschedule.run({
        id: row.id,
        ...(move.start !== undefined ? { start: move.start } : {}),
        ...(move.staffId !== undefined ? { staff_id: move.staffId } : {}),
        ...(move.durationMinutes !== undefined ? { duration_minutes: move.durationMinutes } : {}),
        confirm_overlap: confirmOverlap,
      });
      const resized = move.durationMinutes !== undefined;
      done(t(resized ? 'appointment.grid.resized' : 'appointment.grid.moved'));
    } catch (error) {
      if ((error as ApiError)?.code === 'appointment.overlap_needs_confirmation') {
        pendingMove = { row, move };
        overlap.value = (error as ApiError).message;
        return;
      }
      refused(error);
    }
  }

  async function move(row: AppointmentRow, change: Move): Promise<void> {
    notice.value = null;
    await sendMove(row, change, false);
  }

  async function confirmOverlap(): Promise<void> {
    const waiting = pendingMove;
    overlap.value = null;
    pendingMove = null;
    if (waiting) await sendMove(waiting.row, waiting.move, true);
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

  return { notice, target, cancelOpen, deleteOpen, historyOpen, overlap, deleting, done, changed, run, move, confirmDelete, confirmOverlap };
}
