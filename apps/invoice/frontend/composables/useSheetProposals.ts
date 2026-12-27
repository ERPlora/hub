// What the assistant proposes on an open sheet (INVOICE-F40) while it waits for the person: the sheet's tool, whose run
// reads what the model asks and leaves it waiting, highlighted at its place and out of the figures, and «Accept» and
// «Undo» for each proposal. A quote's customer waits too, with the card of Customers they are, looked up before the
// model hears what was proposed (INVOICE-F41). What waits is changed or taken off by talking too. Nothing of it is the
// document until accepted, so proposing never saves nor changes it.
import type { AssistantPageTool } from '@erplora/ui/components';
import { computed, type Ref, shallowRef } from 'vue';

import type { CustomerSnapshot } from '../../../customer/frontend/components/CustomerSearch.vue';
import type { DraftLine } from '../components/lines';
import type { WantedCustomer } from '../lib/customerMatch';
import type { Money } from '../lib/format';
import { type SheetBlock } from '../lib/sheetBlocks';
import { sheetFigures } from '../lib/sheetFigures';
import { changeWaiting } from '../lib/sheetProposalChanges';
import { onTheSheetNow, proposalNamed, proposalReport, SHEET_PROPOSE } from '../lib/sheetProposalTool';
import { nameOf, type Proposal, type ProposalSheet, type ProposedParty, readProposal, rowsAt, withBlock, withRows } from '../lib/sheetProposals';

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
    money: money.value,
    locale: options.locale(),
    defaultRate: defaultRate.value,
    takesCustomer: !!target.customer,
  };
  return payment ? { ...sheet, payment } : sheet;
}

/** What waits on the sheet, and what the person accepted and undid of it, by name, for the model. */
function waitingOnSheet() {
  const waiting = shallowRef<Proposal[]>([]);
  const settled = { accepted: [] as string[], undone: [] as string[] };
  /** Takes the proposal `id` off what waits, named with what the person `did` with it. */
  function settle(id: number, did: keyof typeof settled): Proposal | undefined {
    const proposal = waiting.value.find((kept) => kept.id === id);
    if (!proposal) return undefined;
    settled[did].push(proposalNamed(proposal));
    waiting.value = waiting.value.filter((kept) => kept !== proposal);
    return proposal;
  }
  /** Nothing waits any more, and nothing was accepted nor undone: the sheet starts again. */
  function clear(): void {
    waiting.value = [];
    settled.accepted = [];
    settled.undone = [];
  }
  return { waiting, settled, settle, clear };
}

/** The sheet's tool. Its description is read at each round of a turn, and ends with what is `now` on the sheet: the
 *  person accepts and undoes there without telling the model. */
function sheetTool(run: AssistantPageTool['run'], now: () => string): AssistantPageTool {
  return {
    ...SHEET_PROPOSE,
    get description() {
      return `${SHEET_PROPOSE.description} ${now()}`;
    },
    run,
  };
}

export function useSheetProposals(target: Target, options: Options) {
  const { lines, money } = target.lines;
  const { waiting, settled, settle, clear } = waitingOnSheet();
  let last = 0;

  const rows = computed<WaitingRows[]>(() =>
    waiting.value
      .filter((proposal): proposal is RowsProposal => proposal.kind === 'rows')
      .map((proposal) => ({ ...proposal, at: rowsAt(lines.value, proposal.section), bases: sheetFigures(proposal.lines, money.value, options.locale()).bases })),
  );
  const blocks = computed(() => waiting.value.filter((proposal): proposal is BlockProposal => proposal.kind === 'block'));
  const customer = computed(() => waiting.value.find((proposal): proposal is CustomerProposal => proposal.kind === 'customer') ?? null);
  const count = computed(() => waiting.value.length);

  /** Makes the changes `args` asks on what waits, then leaves `read` waiting (a customer in place of the one that
   *  waited), and says it all to the model; a change it cannot make leaves everything as it was. */
  function wait(args: Record<string, unknown>, read: ReturnType<typeof readProposal>, party: ProposedParty | null) {
    const { waiting: changed, changed: made } = changeWaiting(args, waiting.value, sheetNow(target, options));
    const added: Proposal[] = [
      ...(read.rows ? [{ id: ++last, kind: 'rows' as const, ...read.rows }] : []),
      ...read.blocks.map((block) => ({ id: ++last, kind: 'block' as const, ...block })),
      ...(party ? [{ id: ++last, kind: 'customer' as const, ...party }] : []),
    ];
    const kept = party ? changed.filter((proposal) => proposal.kind !== 'customer') : changed;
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

  function accept(id: number): void {
    const proposal = settle(id, 'accepted');
    if (!proposal) return;
    if (proposal.kind === 'rows') lines.value = withRows(lines.value, proposal);
    else if (proposal.kind === 'block') target.blocks.value = withBlock(target.blocks.value, proposal);
    else target.customer?.take({ card: proposal.card, name: proposal.customer.name, attention: proposal.customer.attention });
  }

  const undo = (id: number) => void settle(id, 'undone');
  const now = () => onTheSheetNow({ waiting: waiting.value, ...settled, lines: lines.value, money: money.value, locale: options.locale() });
  const tool = sheetTool(propose, now);

  return { rows, blocks, customer, count, accept, undo, clear, nameOf, tool };
}

export type SheetProposals = ReturnType<typeof useSheetProposals>;
