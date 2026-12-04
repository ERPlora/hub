// What the assistant proposes on an open sheet (INVOICE-F40) while it waits for the person: the sheet's tool, whose run
// reads what the model asks and leaves it waiting, highlighted at its place and out of the figures, and «Accept» and
// «Undo» for each proposal. Nothing of it is the document until accepted, so proposing never saves nor changes it.
import type { AssistantPageTool } from '@erplora/ui/components';
import { computed, type Ref, shallowRef } from 'vue';

import type { DraftLine } from '../components/lines';
import type { Money } from '../lib/format';
import { type SheetBlock } from '../lib/sheetBlocks';
import { sheetFigures } from '../lib/sheetFigures';
import { proposalReport, SHEET_PROPOSE } from '../lib/sheetProposalTool';
import { type Proposal, readProposal, rowsAt, withBlock, withRows } from '../lib/sheetProposals';

type Say = (key: string, params?: Record<string, unknown>) => string;
export type RowsProposal = Extract<Proposal, { kind: 'rows' }>;
export type BlockProposal = Extract<Proposal, { kind: 'block' }>;
/** Rows waiting at their place in the table (`at`, before the row there), with each item’s base. */
export type WaitingRows = RowsProposal & { at: number; bases: Map<number, number> };

interface Target {
  lines: { lines: Ref<DraftLine[]>; money: Ref<Money | undefined>; defaultRate: Ref<string> };
  blocks: Ref<SheetBlock[]>;
}

interface Options {
  t: Say;
  locale: () => string;
  /** Its rows are only read (an invoice written from a quote). */
  fixedRows?: () => boolean;
  /** The business’s payment details, which the payment terms of a quote say; none on an invoice. */
  payment?: () => string;
}

export function useSheetProposals(target: Target, options: Options) {
  const { lines, money, defaultRate } = target.lines;
  const waiting = shallowRef<Proposal[]>([]);
  let last = 0;

  const rows = computed<WaitingRows[]>(() =>
    waiting.value
      .filter((proposal): proposal is RowsProposal => proposal.kind === 'rows')
      .map((proposal) => ({ ...proposal, at: rowsAt(lines.value, proposal.section), bases: sheetFigures(proposal.lines, money.value).bases })),
  );
  const blocks = computed(() => waiting.value.filter((proposal): proposal is BlockProposal => proposal.kind === 'block'));
  const count = computed(() => waiting.value.length);

  function sheetNow() {
    const payment = options.payment ? { title: options.t('invoice.sheet.blocks.paymentTitle'), body: options.payment() } : undefined;
    const sheet = { lines: lines.value, money: money.value, locale: options.locale(), defaultRate: defaultRate.value, fixedRows: !!options.fixedRows?.() };
    return payment ? { ...sheet, payment } : sheet;
  }

  function propose(args: Record<string, unknown>) {
    const read = readProposal(args, sheetNow());
    const added: Proposal[] = [
      ...(read.rows ? [{ id: ++last, kind: 'rows' as const, ...read.rows }] : []),
      ...read.blocks.map((block) => ({ id: ++last, kind: 'block' as const, ...block })),
    ];
    waiting.value = [...waiting.value, ...added];
    return proposalReport({ added, pending: waiting.value, lines: lines.value, money: money.value, locale: options.locale() });
  }

  const drop = (id: number) => (waiting.value = waiting.value.filter((proposal) => proposal.id !== id));

  function accept(id: number): void {
    const proposal = waiting.value.find((kept) => kept.id === id);
    if (!proposal) return;
    if (proposal.kind === 'rows') lines.value = withRows(lines.value, proposal);
    else target.blocks.value = withBlock(target.blocks.value, proposal);
    drop(id);
  }

  /** What its «Accept» and «Undo» are named after: its first row, or its block’s title or first line. */
  function nameOf(proposal: Proposal): string {
    if (proposal.kind === 'rows') return proposal.lines[0]?.description ?? '';
    return proposal.block.title || proposal.block.body.split('\n')[0];
  }

  const tool: AssistantPageTool = { ...SHEET_PROPOSE, run: (args) => propose(args) };

  return { rows, blocks, count, accept, undo: drop, nameOf, tool };
}

export type SheetProposals = ReturnType<typeof useSheetProposals>;
