// What stopped the last try on a sheet (a quote's «Save», a manual invoice's «Issue invoice»), on the sheet until it has
// done its job, as the market's forms do (`useRefusal`): each reason until what is written where it is said changes, the
// notice above the sheet until anything changes.
import { useRefusal } from '@erplora/ui/components';
import { computed, shallowRef, watch } from 'vue';

import { blankItem, type DraftLine } from '../components/lines';
import type { SheetBlock } from '../lib/sheetBlocks';
import type { SheetFailure } from '../lib/sheetProblems';

/** What is written on a sheet, where its reasons are said. */
export interface SheetWriting {
  lines: () => readonly DraftLine[];
  blocks: () => readonly SheetBlock[];
  /** What is written under each field of the command the sheet says a reason under, by the field's name. */
  fields: Readonly<Record<string, () => unknown>>;
  /** Everything written on the sheet, to tell that something changed. */
  everything: () => unknown;
}

/** What is written where `key` is said: its row, its block, the rows of the table once it has an item (a blank one is not
 *  sent) or its field. */
function writtenAt(sheet: SheetWriting, key: string): unknown {
  if (key.startsWith('row-')) return sheet.lines().find((line) => `row-${line.uid}` === key);
  if (key.startsWith('block-')) return sheet.blocks().find((block) => `block-${block.uid}` === key);
  if (key === 'lines') {
    const rows = sheet.lines().filter((line) => !blankItem(line));
    return rows.some((line) => line.kind === 'item') ? rows : [];
  }
  return sheet.fields[key]?.();
}

export function useSheetStop(sheet: SheetWriting) {
  const failure = shallowRef<SheetFailure | null>(null);
  const refused = shallowRef<Record<string, string>>({});
  const said = useRefusal(() => (failure.value ? { message: failure.value.message, fields: refused.value } : null));
  /** What was written where each reason is said, when it was said. */
  let atRefusal = new Map<string, string>();

  /** The try stops with `message` above the sheet and each of `fields` where it is written; `retry` offers to try again. */
  function stop(message: string, fields: Record<string, string>, retry = false): void {
    failure.value = { message, retry };
    refused.value = fields;
    atRefusal = new Map(Object.keys(fields).map((key) => [key, JSON.stringify(writtenAt(sheet, key))]));
    said.sayItAllAgain();
  }

  watch(
    () => JSON.stringify(sheet.everything()),
    () => {
      if (!failure.value) return;
      said.changed();
      for (const [key, before] of atRefusal) if (JSON.stringify(writtenAt(sheet, key)) !== before) said.changed(key);
    },
  );

  return {
    stop,
    clear: () => (failure.value = null),
    /** Why the last try stopped, while it still has something to say. */
    failure: computed(() => (said.showsError.value ? failure.value : null)),
    /** What each reason still says, by `row-<uid>`, `block-<uid>`, `lines` and the command's fields. */
    problems: said.fieldErrors,
  };
}
