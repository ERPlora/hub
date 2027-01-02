import { useCommand } from '@erplora/ui/sdk';
import type { Ref } from 'vue';

import { seriesChange, type SlotChange } from '../lib/booking';
import { describeUpdate, type OutcomeText } from '../lib/outcome';
import type { AppointmentRow } from '../../../../frontend/generated/operation-types/appointment';
import { useLocale, useT } from './useT';

export interface SeriesEdit {
  pending: Readonly<Ref<boolean>>;
  /** Changes the slot of `booked` and of every following date of its series; what became of them, in words. */
  run(booked: AppointmentRow, slot: SlotChange): Promise<OutcomeText>;
}

/** «This and all following» (APPOINTMENT-F14), saved the same from the panel and from a drag. */
export function useSeriesEdit(): SeriesEdit {
  const t = useT();
  const locale = useLocale();
  const edit = useCommand('appointment.recurring.update');

  async function run(booked: AppointmentRow, slot: SlotChange): Promise<OutcomeText> {
    const change = seriesChange(booked, slot);
    return describeUpdate(await edit.run(change), change, t, locale.value);
  }

  return { pending: edit.pending, run };
}
