// What the tests of a sheet with the assistant's proposals share: a table with a section, and the proposals over the rows
// and the blocks of a test, in euros at 21 %, with what the assistant's tool proposes on them.
import { type Ref, ref } from 'vue';

import type { DraftLine } from '../components/lines';
import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import { type TakenCustomer, useSheetProposals } from '../composables/useSheetProposals';
import type { SheetBlock } from '../lib/sheetBlocks';
import { PAGE_CALL } from './page-tools';
import { say } from './sheet';

export const EUR = { currency: 'EUR', decimals: 2 };

/** A section «Painting» with its walls, 2 × 100 at 21 %. */
export const PAINTING: DraftLine[] = [
  { uid: 1, kind: 'section', description: 'Painting', quantity: '', price: '', taxRate: '' },
  { uid: 2, kind: 'item', description: 'Walls', quantity: '2', price: '100', taxRate: '21' },
];

/** A quote's customer for `sheetProposals`: Customers finds `card` for any customer, and `take` gets the one accepted. */
export interface QuoteCustomer {
  find: () => Promise<CustomerSnapshot | null>;
  take: (taken: TakenCustomer) => void;
}

/** The proposals of a sheet with `lines` and `blocks` (and a quote's `customer`); `propose` runs the assistant's tool on it. */
export function sheetProposals(lines: Ref<DraftLine[]>, blocks: Ref<SheetBlock[]> = ref([{ uid: 1, kind: 'lines' }]), customer?: QuoteCustomer) {
  const proposals = useSheetProposals({ lines: { lines, money: ref(EUR), defaultRate: ref('21') }, blocks, ...(customer ? { customer } : {}) }, { t: say, locale: () => 'en', document: customer ? 'quote' : 'invoice' });
  const propose = (args: Record<string, unknown>) => proposals.tool.run(args, new AbortController().signal, PAGE_CALL);
  return { proposals, propose };
}
