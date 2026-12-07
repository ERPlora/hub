// Where what waits on a sheet stands once its rows or its blocks change: a change over a row or a block stays over it
// while it is there, also when the sheet is loaded again (as after «Save», with new rows numbered by their place), and
// goes when it is taken off; rows proposed at the end of a section stay at the end of it.
import type { DraftLine } from '../components/lines';
import type { FreeSheetBlock, SheetBlock } from './sheetBlocks';
import type { Proposal } from './sheetProposals';

/** The rows or the blocks of the sheet before and after it changed. */
interface Moved<T> {
  before: readonly T[];
  now: readonly T[];
}

/** Where `was` stands once its list went from `before` to `now`: itself while it is there; when the sheet was loaded again
 *  (as after «Save»: as many, each in its place), the one now in its place if `same` says it is it; else nowhere. */
function standing<T, U extends T>(was: U, { before, now }: Moved<T>, same: (there: T) => there is U): U | null {
  if (now.includes(was)) return was;
  const there = now.length === before.length ? now[before.indexOf(was)] : undefined;
  return there !== undefined && same(there) ? there : null;
}

/** What a change gives (`now`), laid over `there`, the one a load of the sheet put in the place of `old`: what it does
 *  not change, its uid among it, is `there`’s. */
function onto<T extends object>(now: T, old: T, there: T): T {
  const kept = (key: keyof T) => (now[key] === old[key] ? there[key] : now[key]);
  return Object.fromEntries((Object.keys(now) as (keyof T)[]).map((key) => [key, kept(key)])) as T;
}

/** The row a load of the sheet put in the place of `was`, if it says the same. */
const rowStanding = (was: DraftLine, rows: Moved<DraftLine>) =>
  standing(was, rows, (there): there is DraftLine => there.kind === was.kind && there.description.trim() === was.description.trim());

/** The uid of the section rows waiting at its end belong to now: none, the end of the table, once it is gone. */
function sectionNow(section: number | null, rows: Moved<DraftLine>): number | null {
  const was = rows.before.find((line) => line.uid === section);
  return was ? (rowStanding(was, rows)?.uid ?? null) : null;
}

/** `waiting` once the rows of the sheet went from `before` to `now`: each change over a row stays over it, or over the
 *  row a load of the sheet put in its place, and rows proposed at the end of a section at the end of it; a change whose
 *  row was taken off goes with it. */
export function overRows(waiting: readonly Proposal[], rows: Moved<DraftLine>): Proposal[] {
  return waiting.flatMap((proposal): Proposal[] => {
    if (proposal.kind === 'rows') return [{ ...proposal, section: sectionNow(proposal.section, rows) }];
    if (proposal.kind !== 'edit') return [proposal];
    const was = rowStanding(proposal.was, rows);
    return was ? [{ ...proposal, was, now: proposal.now && onto(proposal.now, proposal.was, was) }] : [];
  });
}

/** `waiting` once the blocks of the sheet went from `before` to `now`, as `overRows` does with the rows. */
export function overBlocks(waiting: readonly Proposal[], blocks: Moved<SheetBlock>): Proposal[] {
  return waiting.flatMap((proposal): Proposal[] => {
    if (proposal.kind !== 'block-edit') return [proposal];
    const { kind, title, body } = proposal.was;
    const same = (there: SheetBlock): there is FreeSheetBlock => there.kind === kind && there.title.trim() === title.trim() && there.body.trim() === body.trim();
    const was = standing(proposal.was, blocks, same);
    return was ? [{ ...proposal, uid: was.uid, was, now: proposal.now && onto(proposal.now, proposal.was, was) }] : [];
  });
}
