// What the assistant proposes on an open sheet (INVOICE-F40) while it waits for the person: the sheet's tool, whose run
// reads what the model asks and leaves it waiting, highlighted at its place and out of the figures, and «Accept» and
// «Undo» for each proposal. A quote's customer waits too, with the card of Customers they are, looked up before the
// model hears what was proposed (INVOICE-F41). What waits is changed or taken off by talking too, and so is a row or a
// block already on the sheet, with the change waiting over it (INVOICE-F42). Nothing of it is the document until
// accepted, so proposing never saves nor changes it.
import type { AssistantPageTool } from '@erplora/ui/components';
import { computed, type Ref, type ShallowRef, shallowRef, watch } from 'vue';

import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import type { DraftLine } from '../components/lines';
import type { WantedCustomer } from '../lib/customerMatch';
import type { Money } from '../lib/format';
import { type SheetBlock } from '../lib/sheetBlocks';
import { sheetFigures } from '../lib/sheetFigures';
import { blockName, type BlockEdit, changeWaiting, type RowEdit } from '../lib/sheetProposalChanges';
import { type Added, proposalReport, SHEET_PROPOSE } from '../lib/sheetProposalTool';
import { overBlocks, overRows } from '../lib/sheetProposalPlaces';
import { type Proposal, type ProposalSheet, type ProposedParty, readProposal, rowsAt, withBlock, withBlockEdit, withEdit, withRows } from '../lib/sheetProposals';

type Say = (key: string, params?: Record<string, unknown>) => string;
export type RowsProposal = Extract<Proposal, { kind: 'rows' }>;
export type BlockProposal = Extract<Proposal, { kind: 'block' }>;
export type CustomerProposal = Extract<Proposal, { kind: 'customer' }>;
/** A proposed customer, accepted: its card of Customers, or only its name, and «Attention of» if the document says one. */
export interface TakenCustomer {
  card: CustomerSnapshot | null;
  name: string;
  attention: string;
}
/** Rows waiting at their place in the table (`at`, before the row there), with each item’s base. */
export type WaitingRows = RowsProposal & { at: number; bases: Map<number, number> };

interface Target {
  lines: { lines: Ref<DraftLine[]>; money: Ref<Money | undefined>; defaultRate: Ref<string> };
  blocks: Ref<SheetBlock[]>;
  /** A quote's customer: looked up in Customers, and put on the sheet once accepted. None on an invoice. */
  customer?: { find: (wanted: WantedCustomer) => Promise<CustomerSnapshot | null>; take: (customer: TakenCustomer) => void };
}

interface Options {
  t: Say;
  locale: () => string;
  /** The business’s payment details, which the payment terms of a quote say; none on an invoice. */
  payment?: () => string;
}

/** The sheet as it is now, to read a proposal against. */
function sheetNow(target: Target, options: Options): ProposalSheet {
  const payment = options.payment ? { title: options.t('invoice.sheet.blocks.paymentTitle'), body: options.payment() } : undefined;
  const { lines, money, defaultRate } = target.lines;
  const sheet = {
    lines: lines.value,
    blocks: target.blocks.value,
    money: money.value,
    locale: options.locale(),
    defaultRate: defaultRate.value,
    takesCustomer: !!target.customer,
  };
  return payment ? { ...sheet, payment } : sheet;
}

/** What a call leaves waiting as new: its rows, its blocks and, in place of the customer that waited, the customer it names. */
function addedOf(read: ReturnType<typeof readProposal>, party: ProposedParty | null, id: () => number): Added[] {
  return [
    ...(read.rows ? [{ id: id(), kind: 'rows' as const, ...read.rows }] : []),
    ...read.blocks.map((block) => ({ id: id(), kind: 'block' as const, ...block })),
    ...(party ? [{ id: id(), kind: 'customer' as const, ...party }] : []),
  ];
}

/** What its «Accept» and «Undo» are named after: its first row, its block’s title or first line, or its customer. */
function nameOf(proposal: Proposal): string {
  if (proposal.kind === 'rows') return proposal.lines[0]?.description ?? '';
  if (proposal.kind === 'edit') return proposal.was.description;
  if (proposal.kind === 'customer') return proposal.card?.customer_name ?? proposal.customer.name;
  if (proposal.kind === 'block-edit') return blockName({ block: proposal.was });
  return blockName(proposal);
}

/** What waits on a sheet whose page gives way to the page of the document it saved (a new quote, whose first «Save»
 *  opens the saved one at its own address), with the rows and the blocks it was over, for that page to take. */
let handed: { to: string; waiting: Proposal[]; lines: DraftLine[]; blocks: SheetBlock[]; last: number } | null = null;

/** Where what waits stands as the sheet changes, and as its page gives way to the saved document's: a change over a row
 *  or a block waits while it is on the sheet, also once «Save» loads the sheet again; taken off by hand, it takes its
 *  change with it for good, so the model never hears of a change the person cannot see. `ids` numbers the proposals. */
function useSheetPlaces(waiting: ShallowRef<Proposal[]>, target: Target, ids: { last: number }) {
  const { lines } = target.lines;
  watch(lines, (now, before) => (waiting.value = overRows(waiting.value, { before, now })), { flush: 'sync' });
  watch(target.blocks, (now, before) => (waiting.value = overBlocks(waiting.value, { before, now })), { flush: 'sync' });

  /** Leaves what waits for the page of the document `to`, which takes it once its sheet is loaded. */
  function handTo(to: string): void {
    handed = { to, waiting: waiting.value, lines: lines.value, blocks: target.blocks.value, last: ids.last };
  }

  /** Takes what was left for the page of `to`, each change over the row or the block in its place on the sheet loaded. */
  function takeFrom(to: string): void {
    if (handed?.to !== to) return;
    const left = handed;
    handed = null;
    const placed = overRows(left.waiting, { before: left.lines, now: lines.value });
    waiting.value = overBlocks(placed, { before: left.blocks, now: target.blocks.value });
    ids.last = left.last;
  }

  return { handTo, takeFrom };
}

export function useSheetProposals(target: Target, options: Options) {
  const { lines, money } = target.lines;
  const waiting = shallowRef<Proposal[]>([]);
  const ids = { last: 0 };
  const { handTo, takeFrom } = useSheetPlaces(waiting, target, ids);

  const rows = computed<WaitingRows[]>(() =>
    waiting.value
      .filter((proposal): proposal is RowsProposal => proposal.kind === 'rows')
      .map((proposal) => ({ ...proposal, at: rowsAt(lines.value, proposal.section), bases: sheetFigures(proposal.lines, money.value).bases })),
  );
  const blocks = computed(() => waiting.value.filter((proposal): proposal is BlockProposal => proposal.kind === 'block'));
  const customer = computed(() => waiting.value.find((proposal): proposal is CustomerProposal => proposal.kind === 'customer') ?? null);
  const edits = computed<RowEdit[]>(() => waiting.value.filter((proposal): proposal is RowEdit => proposal.kind === 'edit'));
  const blockEdits = computed<BlockEdit[]>(() => waiting.value.filter((proposal): proposal is BlockEdit => proposal.kind === 'block-edit'));
  const count = computed(() => waiting.value.length);

  /** Makes the changes `args` asks on what waits and on the sheet, then leaves `read` waiting (a customer in place of the one that
   *  waited), and says it all to the model; a change it cannot make leaves everything as it was. */
  function wait(args: Record<string, unknown>, read: ReturnType<typeof readProposal>, party: ProposedParty | null) {
    const { waiting: changed, changed: made, edits } = changeWaiting(args, waiting.value, sheetNow(target, options));
    const added = addedOf(read, party, () => ++ids.last);
    const numbered = [...changed, ...edits].map((proposal) => (proposal.id ? proposal : { ...proposal, id: ++ids.last }));
    const kept = party ? numbered.filter((proposal) => proposal.kind !== 'customer') : numbered;
    waiting.value = [...kept, ...added];
    return proposalReport({ added, changed: made, pending: waiting.value, lines: lines.value, money: money.value, locale: options.locale() });
  }

  /** What the model asks, waiting on the sheet: at once, or once its customer is looked up in Customers. «Stop» meanwhile
   *  leaves nothing waiting. */
  function propose(args: Record<string, unknown>, signal: AbortSignal) {
    const sheet = sheetNow(target, options);
    const read = readProposal(args, sheet);
    // Tried before Customers is searched, so a change it cannot make is heard at once; made on what waits by then.
    changeWaiting(args, waiting.value, sheet);
    const wanted = read.customer;
    if (!wanted || !target.customer) return wait(args, read, null);
    return target.customer.find({ name: wanted.name, taxId: wanted.taxId }).then((card) => (signal.aborted ? undefined : wait(args, read, { customer: wanted, card })));
  }

  const drop = (id: number) => (waiting.value = waiting.value.filter((proposal) => proposal.id !== id));

  function accept(id: number): void {
    const proposal = waiting.value.find((kept) => kept.id === id);
    if (!proposal) return;
    if (proposal.kind === 'rows') lines.value = withRows(lines.value, proposal);
    else if (proposal.kind === 'edit') lines.value = withEdit(lines.value, proposal);
    else if (proposal.kind === 'block-edit') target.blocks.value = withBlockEdit(target.blocks.value, proposal);
    else if (proposal.kind === 'block') target.blocks.value = withBlock(target.blocks.value, proposal);
    else target.customer?.take({ card: proposal.card, name: proposal.customer.name, attention: proposal.customer.attention });
    drop(id);
  }

  const tool: AssistantPageTool = { ...SHEET_PROPOSE, run: propose };

  return { rows, blocks, customer, edits, blockEdits, count, accept, undo: drop, nameOf, tool, handTo, takeFrom };
}

export type SheetProposals = ReturnType<typeof useSheetProposals>;
