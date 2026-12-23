// A button that adds a row to a list the page keeps, or removes one, sends no command and stays on, so the shell's guard
// cannot tell its double tap from two taps: «Add this payment» of a split took two payments. `withRow` and `withoutRow`
// (`lib/form-rows.ts`) tell the guard. This reads every frontend source of the Hub for a row added or removed without them:
// a new row (an object, a list or what a call makes) put after the rows a ref or a field holds, or a list left without the
// row at one place.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';

const THE_ONE_WAY = 'base/frontend/lib/form-rows.ts';

/** What only looks like it: a repeated tap there adds nothing more. */
const NOT_A_REPEATABLE_TAP: Record<string, string> = {
  'apps/flow/frontend/components/AssistantStepPanel.vue': 'a tool already chosen is not added again',
  'apps/sales_order/frontend/composables/useOrderDraft.ts': 'a product already in the order changes its line',
  'apps/task/frontend/components/TaskSheet.vue': 'the way back from a subtask, whose window replaces what was tapped',
  'apps/website/frontend/components/GalleryEditor.vue': 'a photo comes in when its upload ends, not with a tap',
};

const ADDED = /(?:\[\s*\.\.\.[\w.]*\.\w+|\b(\w+) = \[\s*\.\.\.\1),\s*(?:\{|\[|\w[\w.]*\()/g;
const REMOVED = /\.filter\(\s*\(_\w*,\s*(\w+)\)\s*=>\s*(?:\1\s*!==\s*\w+|\w+\s*!==\s*\1)\s*\)/g;

/** The lines of `source` that add or remove a row by themselves. */
function ownRows(source: string): number[] {
  return [ADDED, REMOVED].flatMap((pattern) => [...source.matchAll(pattern)].map((match) => source.slice(0, match.index).split('\n').length));
}

/** The file of a finding (`<path>:<line>`). */
const fileOf = (finding: string): string => finding.replace(/:\d+$/, '');

describe('guardrail: a row added to or removed from a form goes through withRow and withoutRow', () => {
  it.each([
    "rows.value = [...rows.value, { path: '' }];",
    '@click="setLines([...form.lines, newLine()])"',
    '@click="dishes = [...dishes, dish()]"',
    "setHeaders([...headers.value, ['', '']]);",
    'legs.value = [\n  ...legs.value,\n  { ...leg, id },\n];',
    'dishes.value = dishes.value.filter((_, i) => i !== index);',
    '@click="setLines(form.lines.filter((_row, at) => index !== at))"',
  ])('sees %s', (source) => expect(ownRows(source)).toHaveLength(1));

  it.each([
    'rows.value = withRow(rows.value, blank());',
    'return [...figures, { id: 1 }];',
    'marks.value = [...marks.value, line.id];',
    'picked.value = [...picked.value, ...found.value.map((one) => one.id)];',
    'rows.value = rows.value.filter((row) => row.id !== id);',
    'return cards.filter((_, at) => !heard[at]);',
  ])('lets %s be', (source) => expect(ownRows(source)).toEqual([]));

  it('no frontend source of the Hub adds or removes a row by itself, and every exception is still there', async () => {
    const found = Object.values(await findingsByApp(hubFrontends({ ui: false }), ownRows)).flat();
    expect(found.filter((each) => fileOf(each) !== THE_ONE_WAY && !(fileOf(each) in NOT_A_REPEATABLE_TAP))).toEqual([]);
    expect(Object.keys(NOT_A_REPEATABLE_TAP).filter((file) => !found.some((each) => fileOf(each) === file))).toEqual([]);
  });
});
