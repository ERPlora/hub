// What a quote's or a manual invoice's sheet has that it did not open with, and Back that asks before losing it.
import { computed, type Ref, shallowRef, watch } from 'vue';

import { useLeaveGuard } from '../../../../base/frontend/lib/leave-guard';
import type { DraftLine } from '../components/lines';
import { useT } from './useT';

/** Whether `fields` and the rows differ from what they were at the last `take()`. An untouched row follows the
 *  territory's rate when it arrives (useDocumentLines): that is no change of the person's. */
export function useChanges(fields: () => string, lines: Ref<DraftLine[]>, defaultRate: Ref<string>) {
  const openedFields = shallowRef(fields());
  const openedLines = shallowRef(JSON.stringify(lines.value));
  const dirty = computed(() => fields() !== openedFields.value || JSON.stringify(lines.value) !== openedLines.value);
  watch(defaultRate, (now, before) => {
    const kept = JSON.parse(openedLines.value) as DraftLine[];
    openedLines.value = JSON.stringify(kept.map((line) => (line.kind === 'item' && line.taxRate === before ? { ...line, taxRate: now } : line)));
  });
  const take = () => {
    openedFields.value = fields();
    openedLines.value = JSON.stringify(lines.value);
  };
  return { dirty, take };
}

/** Leaving with `dirty` asks «Discard the changes?», `message` (a key) saying what would be lost. */
export function useSheetLeave(dirty: () => boolean, message: string) {
  const t = useT();
  return useLeaveGuard(dirty, () => ({
    title: t('invoice.sheet.unsaved.title'),
    message: t(message),
    confirmLabel: t('invoice.sheet.unsaved.discard'),
    cancelLabel: t('invoice.sheet.unsaved.keep'),
  }));
}
