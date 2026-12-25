// What a sheet cannot send yet and where it says it, the same for a quote and a manual invoice: each row and free block
// still to complete under itself, and the table without any item under the table. A field the server refuses goes
// under the row or the block it names by its place in the body (`lines.<n>.<field>`, `blocks.<n>.<field>`); any other
// keeps its own name, also `lines` or `blocks` as a whole (more rows than fit), which the notice above the sheet says too:
// a long table hides what is under it.
import type { FormModalError } from '@erplora/ui/components';

import { blankItem, type DraftLine, itemReady } from '../components/lines';
import { readQuantity } from './quantity';
import { typed } from './quote';
import { emptyBlockUids, type SheetBlock } from './sheetBlocks';

type Say = (key: string, params?: Record<string, unknown>) => string;

/** Why a sheet was not saved or issued, said above it. */
export interface SheetFailure {
  message: string;
  /** The server could not take it: pressing again may work. */
  retry: boolean;
}

/** Each reading is written as the sheet reads it back, so copying one settles it. */
function itemProblem(line: DraftLine, t: Say, locale: string): string | null {
  const quantity = readQuantity(line.quantity, locale);
  if (!quantity.ok && quantity.reason === 'two_ways') {
    const [grouped, decimal] = [quantity.grouped, quantity.decimal].map((reading) => typed(reading, locale, 3));
    return t('invoice.sheet.problems.quantityTwoWays', { typed: line.quantity.trim(), grouped, decimal });
  }
  return itemReady(line, locale) ? null : t('invoice.sheet.problems.item');
}

function rowProblem(line: DraftLine, t: Say, locale: string): string | null {
  if (line.kind === 'section') return line.description.trim() ? null : t('invoice.sheet.problems.section');
  if (line.kind === 'note') return line.description.trim() ? null : t('invoice.sheet.problems.note');
  return itemProblem(line, t, locale);
}

/** What the table and the free blocks cannot send yet, by `row-<uid>`, `block-<uid>` and `lines`; a blank item is not
 *  sent, so it is no part of it. */
export function rowsProblems(sheet: { lines: readonly DraftLine[]; blocks: readonly SheetBlock[] }, t: Say, locale: string): Record<string, string> {
  const found: Record<string, string> = {};
  const lines = sheet.lines.filter((line) => !blankItem(line));
  for (const line of lines) {
    const problem = rowProblem(line, t, locale);
    if (problem) found[`row-${line.uid}`] = problem;
  }
  for (const uid of emptyBlockUids(sheet.blocks)) found[`block-${uid}`] = t('invoice.sheet.problems.block');
  if (!lines.some((line) => line.kind === 'item')) found.lines = t('invoice.sheet.problems.noItem');
  return found;
}

interface Rows {
  lines: readonly { uid: number }[];
  blocks: readonly { uid: number }[];
}

/** Each refused field of the command where the sheet says it. */
function placed(fields: Readonly<Record<string, string>>, sheet: Rows): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, message] of Object.entries(fields)) {
    const [list, index] = key.split('.');
    if (index === undefined) out[list] = message;
    else if (list === 'lines') out[`row-${sheet.lines[Number(index)]?.uid}`] = message;
    else if (list === 'blocks') out[`block-${sheet.blocks[Number(index)]?.uid}`] = message;
    else out[list] = message;
  }
  return out;
}

/** What the server's refusal says above the sheet (`fallback` when it said nothing) and each refused field in its place. */
export function refusedOnSheet(answer: FormModalError | null, fallback: string, sheet: Rows): [message: string, fields: Record<string, string>] {
  const fields = answer?.fields ?? {};
  return [fields.lines ?? fields.blocks ?? answer?.message ?? fallback, placed(fields, sheet)];
}
