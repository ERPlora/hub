// A drag moves the appointment and a stretch changes its length (APPOINTMENT-F04). A date of a series asks first whether
// the following ones change too; closing the question leaves everything as it was. An overlap asks «Book anyway».
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { computed, type Ref, ref, shallowRef } from 'vue';

import { asksScope, type Move, movedSlot } from '../lib/booking';
import { sayOutcome } from '../lib/say-outcome';
import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';
import { useSeriesEdit } from './useSeriesEdit';
import { useT } from './useT';

export interface AgendaMove {
  /** Why the time it was dropped on needs a «Book anyway»; `null`: nothing to ask. */
  overlap: Ref<string | null>;
  /** «This appointment only» or «This and all following» is being asked. */
  scopeOpen: Ref<boolean>;
  move(row: AppointmentRow, move: Move): Promise<void>;
  chooseScope(scope: 'one' | 'following'): Promise<void>;
  confirmOverlap(): Promise<void>;
}

interface Waiting {
  row: AppointmentRow;
  move: Move;
}

const rescheduleOf = ({ row, move }: Waiting) => ({
  id: row.id,
  ...(move.start !== undefined ? { start: move.start } : {}),
  ...(move.staffId !== undefined ? { staff_id: move.staffId } : {}),
  ...(move.durationMinutes !== undefined ? { duration_minutes: move.durationMinutes } : {}),
});

export function useAgendaMove(tell: { notice: Ref<string | null>; done: (text: string) => void; refused: (error: unknown) => void }): AgendaMove {
  const t = useT();
  const reschedule = useCommand('appointment.appointment.reschedule');
  const series = useSeriesEdit();
  const overlap = ref<string | null>(null);
  const overlapping = shallowRef<Waiting | null>(null);
  const repeated = shallowRef<Waiting | null>(null);
  const scopeOpen = computed({
    get: () => repeated.value !== null,
    set: (open) => (repeated.value = open ? repeated.value : null),
  });

  async function send({ row, move }: Waiting, confirmOverlap: boolean): Promise<void> {
    try {
      await reschedule.run({ ...rescheduleOf({ row, move }), confirm_overlap: confirmOverlap });
      tell.done(t(move.durationMinutes !== undefined ? 'appointment.grid.resized' : 'appointment.grid.moved'));
    } catch (error) {
      if ((error as ApiError)?.code === 'appointment.overlap_needs_confirmation') {
        overlapping.value = { row, move };
        overlap.value = (error as ApiError).message;
        return;
      }
      tell.refused(error);
    }
  }

  async function move(row: AppointmentRow, change: Move): Promise<void> {
    tell.notice.value = null;
    if (asksScope(row, movedSlot(row, change))) repeated.value = { row, move: change };
    else await send({ row, move: change }, false);
  }

  /** The question goes with its first answer, so a second press sends nothing. */
  async function chooseScope(scope: 'one' | 'following'): Promise<void> {
    const waiting = repeated.value;
    repeated.value = null;
    if (!waiting) return;
    if (scope === 'one') return send(waiting, false);
    try {
      sayOutcome(await series.run(waiting.row, movedSlot(waiting.row, waiting.move)));
    } catch (error) {
      tell.refused(error);
    }
  }

  async function confirmOverlap(): Promise<void> {
    const waiting = overlapping.value;
    overlap.value = null;
    overlapping.value = null;
    if (waiting) await send(waiting, true);
  }

  return { overlap, scopeOpen, move, chooseScope, confirmOverlap };
}
