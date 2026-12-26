// What a quote's or a manual invoice's sheet has that it did not open with.
import { computed, type Ref, shallowRef, watch } from 'vue';

import type { DraftLine } from '../components/lines';

/** `lines` as the person wrote them: the rate of an item of the catalog is its tax category's, not theirs. */
const writtenOn = (lines: readonly DraftLine[]): string =>
  JSON.stringify(lines.map((line) => (line.taxCategoryKey ? { ...line, taxRate: undefined, surchargeRate: undefined } : line)));

/** Whether `fields` and the rows differ from what they were at the last `take()`. An untouched row follows the
 *  territory's rate when it arrives (useDocumentLines): that is no change of the person's. */
export function useChanges(fields: () => string, lines: Ref<DraftLine[]>, defaultRate: Ref<string>) {
  const openedFields = shallowRef(fields());
  const openedLines = shallowRef(writtenOn(lines.value));
  const dirty = computed(() => fields() !== openedFields.value || writtenOn(lines.value) !== openedLines.value);
  watch(defaultRate, (now, before) => {
    const kept = JSON.parse(openedLines.value) as DraftLine[];
    openedLines.value = JSON.stringify(kept.map((line) => (line.kind === 'item' && line.taxRate === before ? { ...line, taxRate: now } : line)));
  });
  const take = () => {
    openedFields.value = fields();
    openedLines.value = writtenOn(lines.value);
  };
  return { dirty, take };
}
