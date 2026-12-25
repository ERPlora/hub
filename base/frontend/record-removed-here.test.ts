// A record that a screen follows live and removes from itself, by deleting, erasing or discarding it, goes through
// `lib/removed-here.ts`: a page at the record's own address with `useRemovedPage`, a sheet with `useRemovedHere`. Its live
// read hears that the record is gone before the answer to the removal or while the screen leaves it, and a screen that
// did not know it was the one removing it said that the record did not exist (Customers, Price lists, Tasks). This guard
// reads every source of the Hub that follows one record live by its id (`useLive('<app>.<entity>.get|detail', () => ({ id:
// <a prop or a ref> }))`) and removes it, by a command of that record's own entity or by a dialog that says so
// (`@deleted`, `@erased`, `@discarded`): each one goes through the piece. And each one races that removal against the live
// notice in its own tests (`<Name>.test.ts` or `<Name>.<what>.test.ts` beside it) through `__tests__/removal-race.ts`,
// which counts any inline notice the screen paints meanwhile and not only the one its test names, so a second way of
// saying that the record is missing («could not be loaded») does not slip by, and tells every live read that names the
// record, so neither does a panel of the screen that follows it by itself.
import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { findingsByApp, HUB, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const FOLLOWED = /useLive\(\s*'([a-z_]+)\.([a-z_]+)\.(?:get|detail)'\s*,\s*\(\)\s*=>\s*\(\{\s*id:\s*(?:props\.[A-Za-z]+|[A-Za-z_]+\.value)\b/g;
const REMOVED_BY_A_DIALOG = /@(deleted|erased|discarded)=/;
const THROUGH_THE_PIECE = /\buseRemoved(Here|Page)\(/;
/** Removals that keep the record, so its live read never says it is gone. */
const KEEP_THE_RECORD = new Set([
  // Erasing a WhatsApp conversation empties its personal data and keeps it, closed and marked as erased.
  'whatsapp_inbox.conversation.erase',
]);

const lineAt = (text: string, index: number): number => text.slice(0, index).split('\n').length;

/** The line of `text` that removes a record the source follows live, or null when it removes none. */
export function removalLine(text: string): number | null {
  for (const followed of text.matchAll(FOLLOWED)) {
    const command = new RegExp(`useCommand\\(\\s*'(${followed[1]}\\.${followed[2]}\\.(?:delete|erase|discard))'`, 'g');
    const removal = [...text.matchAll(command)].find((found) => !KEEP_THE_RECORD.has(found[1])) ?? REMOVED_BY_A_DIALOG.exec(text);
    if (removal) return lineAt(text, removal.index);
  }
  return null;
}

/** The line that removes a record the source follows when it does not go through the piece. */
export function removedWithoutThePiece(text: string): number[] {
  const line = removalLine(text);
  return line !== null && !THROUGH_THE_PIECE.test(text) ? [line] : [];
}

const RACED = /\braceRemoval\(/;

/** The line that removes a record the source follows when none of its own tests races that removal through the shared
 *  race. */
export function removedUnraced(text: string, tests: string[]): number[] {
  const line = removalLine(text);
  return line !== null && !tests.some((test) => RACED.test(test)) ? [line] : [];
}

/** The tests of `file` beside it: `<Name>.test.ts` and `<Name>.<what>.test.ts`. */
function ownTests(file: string): string[] {
  const name = basename(file).replace(/\.(vue|ts)$/, '');
  const own = (entry: string) => entry === `${name}.test.ts` || (entry.startsWith(`${name}.`) && entry.endsWith('.test.ts'));
  return readdirSync(dirname(file))
    .filter(own)
    .map((entry) => readFileSync(join(dirname(file), entry), 'utf8'));
}

/** `removedUnraced` with the tests beside `file`, read only when it removes the record it follows. */
export function removedUnracedBeside(text: string, file: string): number[] {
  return removedUnraced(text, removalLine(text) === null ? [] : ownTests(file));
}

const removing = (text: string): number[] => {
  const line = removalLine(text);
  return line === null ? [] : [line];
};

describe('guardrail: a record removed from the screen that follows it goes through useRemovedHere or useRemovedPage (record-removed-here)', () => {
  const follows = "const { data } = useLive('pricing.price_list.get', () => ({ id: props.id }));";

  it('counts a source that removes the record it follows, by its own command or by a dialog, without the piece', () => {
    expect(removedWithoutThePiece([follows, "const remove = useCommand('pricing.price_list.delete');"].join('\n'))).toEqual([2]);
    expect(removedWithoutThePiece([follows, '', '<ListConfirm @deleted="router.replace(LIST)" />'].join('\n'))).toEqual([3]);
    const customer = "const card = useLive('customer.customer.detail', () => ({ id: props.id }));\n<ErasePanel @erased=\"back\" />";
    expect(removedWithoutThePiece(customer)).toEqual([2]);
    const expense = "const live = useLive('expense.expense.get', () => ({ id: props.id }));\nuseCommand('expense.expense.discard');";
    expect(removedWithoutThePiece(expense)).toEqual([2]);
  });

  it('counts a sheet that follows its record by another prop or by a ref, also when another read comes first', () => {
    const project = "const detail = useLive('task.project.detail', () => ({ id: props.projectId }));\nconst remove = useCommand('task.project.delete');";
    expect(removedWithoutThePiece(project)).toEqual([2]);
    const task = [
      "const author = useLive('staff.member.detail', () => ({ id: authorId.value }));",
      "const detail = useLive('task.task.detail', () => ({ id: current.value }));",
      "const remove = useCommand('task.task.delete');",
    ].join('\n');
    expect(removedWithoutThePiece(task)).toEqual([3]);
    expect(removedWithoutThePiece(`${task}\nconst { removing } = useRemovedHere(() => current.value);`)).toEqual([]);
  });

  it('counts nothing that goes back through the piece, removes another record or follows none of its own', () => {
    const piece = "const { backToList } = useRemovedPage('/pricing/lists', () => props.id, () => open.value);";
    expect(removedWithoutThePiece([follows, piece, '<ListConfirm @deleted="backToList" />'].join('\n'))).toEqual([]);
    expect(removedWithoutThePiece([follows, "useCommand('pricing.price_item.remove');"].join('\n'))).toEqual([]);
    expect(removedWithoutThePiece([follows, "useCommand('pricing.price_item.delete');"].join('\n'))).toEqual([]);
    expect(removedWithoutThePiece("useLive('pricing.price_list.list', {});\n<ListConfirm @deleted=\"reload\" />")).toEqual([]);
  });

  it('counts neither a list read by its parent\'s id nor a removal that keeps the record', () => {
    const notes = "useLive('whatsapp_inbox.note.list', () => ({ id: props.conversationId, limit: 100 }));\nuseCommand('whatsapp_inbox.note.delete');";
    expect(removedWithoutThePiece(notes)).toEqual([]);
    const conversation = "useLive('whatsapp_inbox.conversation.detail', () => ({ id: props.conversationId }));\nuseCommand('whatsapp_inbox.conversation.erase');";
    expect(removedWithoutThePiece(conversation)).toEqual([]);
  });

  it('no source of the Hub removes the record it follows without going through the piece', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: false }), removedWithoutThePiece)).flat();
    expect(found, 'remove it through useRemovedPage or useRemovedHere (base/frontend/lib/removed-here.ts) and read removingHere before saying the record is gone').toEqual([]);
  }, NO_CLOCK);

  it('counts a source that removes the record it follows unless one of its own tests races that removal through the shared race', () => {
    const task = "const detail = useLive('task.task.detail', () => ({ id: current.value }));\nconst remove = useCommand('task.task.delete');";
    expect(removedUnraced(task, [])).toEqual([2]);
    expect(removedUnraced(task, ["it('deletes', () => { expect(s.inDoc('task-sheet-gone')).toBeNull(); });"])).toEqual([2]);
    expect(removedUnraced(task, ["it('opens', () => {});", 'expect(await raceRemoval(first, race)).toBe(false);'])).toEqual([]);
    expect(removedUnraced("useLive('task.task.list', {});", [])).toEqual([]);
  });

  it('reads the tests beside the source: those of the task sheet race its removal, those of the box beside it do not', () => {
    const task = "const detail = useLive('task.task.detail', () => ({ id: current.value }));\nconst remove = useCommand('task.task.delete');";
    const beside = (name: string) => join(HUB, 'apps', 'task', 'frontend', 'components', name);
    expect(removedUnracedBeside(task, beside('TaskSheet.vue'))).toEqual([]);
    expect(removedUnracedBeside(task, beside('ComposeBox.vue'))).toEqual([2]);
  });

  it('every source of the Hub that removes the record it follows races that removal in its own tests through the shared race', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: false }), removedUnracedBeside)).flat();
    expect(found, 'race the removal in <Name>.test.ts with raceRemoval (base/frontend/__tests__/removal-race.ts), which watches every inline notice of the screen').toEqual([]);
  }, NO_CLOCK);

  it('reads the screens that remove the record they follow', async () => {
    const pages = Object.values(await findingsByApp(hubFrontends({ ui: false }), removing)).flat();
    expect(pages.length, 'the scan reads no screen that removes the record it follows: it is blind').toBeGreaterThanOrEqual(6);
  }, NO_CLOCK);
});
