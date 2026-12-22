// A record at its own address that is deleted, erased or discarded from its own page goes back to its list through
// `lib/removed-here.ts`. Its live read hears that the record is gone before the answer to the removal or on the way
// back, and a page that did not know it was the one removing it said that the record did not exist (Customers, Price
// lists). This guard reads every source of the Hub that follows its own record live (`useLive(<op>, () => ({ id:
// props.id }))`) and removes it, by a command of that record's own entity or by a dialog that says so (`@deleted`,
// `@erased`, `@discarded`): each one goes back through the piece.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const OWN_RECORD = /useLive\(\s*'([a-z_]+)\.([a-z_]+)\.[a-z_]+'\s*,\s*\(\)\s*=>\s*\(\{\s*id:\s*props\.id\b/;
const REMOVED_BY_A_DIALOG = /@(deleted|erased|discarded)=/;
const THROUGH_THE_PIECE = /\buseRemovedHere\(/;

const lineAt = (text: string, index: number): number => text.slice(0, index).split('\n').length;

/** The line of `text` that removes the record the source follows live, or null when it removes none. */
export function removalLine(text: string): number | null {
  const own = OWN_RECORD.exec(text);
  if (!own) return null;
  const command = new RegExp(`useCommand\\(\\s*'${own[1]}\\.${own[2]}\\.(delete|erase|discard)'`);
  const removal = command.exec(text) ?? REMOVED_BY_A_DIALOG.exec(text);
  return removal ? lineAt(text, removal.index) : null;
}

/** The line that removes the source's own record when it does not go back through the piece. */
export function removedWithoutThePiece(text: string): number[] {
  const line = removalLine(text);
  return line !== null && !THROUGH_THE_PIECE.test(text) ? [line] : [];
}

const removing = (text: string): number[] => {
  const line = removalLine(text);
  return line === null ? [] : [line];
};

describe('guardrail: a record removed from its own page goes back through useRemovedHere (record-removed-here)', () => {
  const follows = "const { data } = useLive('pricing.price_list.get', () => ({ id: props.id }));";

  it('counts a source that removes the record it follows, by its own command or by a dialog, without the piece', () => {
    expect(removedWithoutThePiece([follows, "const remove = useCommand('pricing.price_list.delete');"].join('\n'))).toEqual([2]);
    expect(removedWithoutThePiece([follows, '', '<ListConfirm @deleted="router.replace(LIST)" />'].join('\n'))).toEqual([3]);
    const customer = "const card = useLive('customer.customer.detail', () => ({ id: props.id }));\n<ErasePanel @erased=\"back\" />";
    expect(removedWithoutThePiece(customer)).toEqual([2]);
    const expense = "const live = useLive('expense.expense.get', () => ({ id: props.id }));\nuseCommand('expense.expense.discard');";
    expect(removedWithoutThePiece(expense)).toEqual([2]);
  });

  it('counts nothing that goes back through the piece, removes another record or follows none of its own', () => {
    const piece = "const { backToList } = useRemovedHere('/pricing/lists', () => open.value);";
    expect(removedWithoutThePiece([follows, piece, '<ListConfirm @deleted="backToList" />'].join('\n'))).toEqual([]);
    expect(removedWithoutThePiece([follows, "useCommand('pricing.price_item.remove');"].join('\n'))).toEqual([]);
    expect(removedWithoutThePiece([follows, "useCommand('pricing.price_item.delete');"].join('\n'))).toEqual([]);
    expect(removedWithoutThePiece("useLive('pricing.price_list.list', {});\n<ListConfirm @deleted=\"reload\" />")).toEqual([]);
  });

  it('no source of the Hub removes the record it follows without going back through the piece', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: false }), removedWithoutThePiece)).flat();
    expect(found, 'go back with useRemovedHere (base/frontend/lib/removed-here.ts) and read removingHere before saying the record is gone').toEqual([]);
  }, NO_CLOCK);

  it('reads the pages that remove their own record', async () => {
    const pages = Object.values(await findingsByApp(hubFrontends({ ui: false }), removing)).flat();
    expect(pages.length, 'the scan reads no page that removes its own record: it is blind').toBeGreaterThanOrEqual(4);
  }, NO_CLOCK);
});
