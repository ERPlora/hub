// What the tests of a sheet with the assistant's proposals share: a table with a section, and the proposals over the rows
// and the blocks of a test, in euros at 21 %, with what the assistant's tool proposes on them.
import { type Ref, ref } from 'vue';

import type { DraftLine } from '../components/lines';
import { useSheetProposals } from '../composables/useSheetProposals';
import type { SheetBlock } from '../lib/sheetBlocks';
import { say } from './sheet';

export const EUR = { currency: 'EUR', decimals: 2 };

/** A section «Painting» with its walls, 2 × 100 at 21 %. */
export const PAINTING: DraftLine[] = [
  { uid: 1, kind: 'section', description: 'Painting', quantity: '', price: '', taxRate: '' },
  { uid: 2, kind: 'item', description: 'Walls', quantity: '2', price: '100', taxRate: '21' },
];

/** The proposals of a sheet with `lines` and `blocks`; `propose` runs the assistant's tool on it. */
export function sheetProposals(lines: Ref<DraftLine[]>, blocks: Ref<SheetBlock[]> = ref([{ uid: 1, kind: 'lines' }])) {
  const proposals = useSheetProposals({ lines: { lines, money: ref(EUR), defaultRate: ref('21') }, blocks }, { t: say, locale: () => 'en' });
  const propose = (args: Record<string, unknown>) => proposals.tool.run(args, new AbortController().signal);
  return { proposals, propose };
}
