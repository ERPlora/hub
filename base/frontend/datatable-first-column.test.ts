// The first column of a DataTable names its row whole in every width: where it does not fit, it wraps between words,
// and the table measures its widest word so that none breaks inside. A page that paints that column with a slot of its
// own must not cut it with «…» either. This guard reads each page's sources: the slot of the first column of each of
// its tables, and the styles that cut a box with an ellipsis. A `<small>` line under the name (a message's preview)
// may end in «…»: it is not the name.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const WHOLE =
  'the first column of a DataTable names its row whole: drop the ellipsis (text-overflow, white-space: nowrap) of the ' +
  'box that paints the name in its slot; the table wraps it between words';

const COLUMNS = /DataTableColumn<[^>]*>\[\]\s*(?:>\s*\(\s*\(\)\s*=>\s*|=\s*)\[/g;
const STYLE = /<style[^>]*>([\s\S]*?)<\/style>/g;
const RULE = /([^{}]+)\{([^}]*)\}/g;
const ELLIPSIS = /text-overflow:\s*ellipsis/;
const TAG = /<([a-zA-Z][\w-]*)([^>]*)>/g;
const STATIC_CLASS = /(?:^|\s)class="([^"]*)"/;

/** The text of the object that opens at `start` (its `{`), braces balanced; '' when none opens there. */
function objectAt(text: string, start: number): string {
  const open = text.slice(start).search(/\S/);
  if (text[start + open] !== '{') return '';
  let depth = 0;
  for (let index = start + open; index < text.length; index++) {
    if (text[index] === '{') depth++;
    else if (text[index] === '}' && --depth === 0) return text.slice(start + open, index + 1);
  }
  return '';
}

/** The slot each table of the component paints its first column with (`cell: '<slot>'`). */
function firstColumnSlots(text: string): string[] {
  const slots: string[] = [];
  for (const columns of text.matchAll(COLUMNS)) {
    const afterComments = columns.index + columns[0].length + (/^(?:\s*\/\/[^\n]*\n)*/.exec(text.slice(columns.index + columns[0].length))?.[0].length ?? 0);
    const cell = /\bcell:\s*'([^']+)'/.exec(objectAt(text, afterComments));
    if (cell) slots.push(cell[1]);
  }
  return slots;
}

/** Where the body of `<template #slot …>` starts and ends, nested templates balanced; none when there is no such slot. */
function slotBody(text: string, slot: string): { from: number; to: number } | null {
  const opening = new RegExp(`<template\\s+(?:#|v-slot:)${slot}(?=[\\s=>])[^>]*>`).exec(text);
  if (!opening) return null;
  const from = opening.index + opening[0].length;
  let depth = 1;
  for (const tag of text.slice(from).matchAll(/<(\/?)template\b[^>]*>/g)) {
    depth += tag[1] ? -1 : 1;
    if (depth === 0) return { from, to: from + tag.index };
  }
  return null;
}

/** The classes the component's styles cut with an ellipsis: the class a rule with `text-overflow: ellipsis` styles. */
function cutClasses(text: string): Set<string> {
  const cut = new Set<string>();
  for (const style of text.matchAll(STYLE)) {
    for (const [, selectors, body] of style[1].matchAll(RULE)) {
      if (!ELLIPSIS.test(body)) continue;
      for (const selector of selectors.split(',')) {
        const subject = selector.trim().split(/[\s>+~]+/).pop() ?? '';
        for (const name of subject.matchAll(/\.([\w-]+)/g)) cut.add(name[1]);
      }
    }
  }
  return cut;
}

/** The lines of `text` (a component) where the slot of a table's first column has a box its styles cut with «…». */
export function cutFirstColumns(text: string, name: string): number[] {
  if (!name.endsWith('.vue')) return [];
  const cut = cutClasses(text);
  const lines: number[] = [];
  for (const slot of firstColumnSlots(text)) {
    const body = slotBody(text, slot);
    if (!body) continue;
    for (const tag of text.slice(body.from, body.to).matchAll(TAG)) {
      const classes = STATIC_CLASS.exec(tag[2])?.[1].split(/\s+/) ?? [];
      if (tag[1] !== 'small' && classes.some((one) => cut.has(one))) lines.push(text.slice(0, body.from + tag.index).split('\n').length);
    }
  }
  return lines;
}

describe('guardrail: the first column of a DataTable is never cut with «…»', () => {
  const component = (columns: string, slot: string, style: string) =>
    [
      '<script setup lang="ts">',
      `const columns = computed<DataTableColumn<Row>[]>(() => [`,
      '  // The name, with its photo.',
      columns,
      ']);',
      '</script>',
      '<template>',
      '  <DataTable :columns="columns">',
      slot,
      '  </DataTable>',
      '</template>',
      '<style scoped>',
      style,
      '</style>',
    ].join('\n');

  it('finds the box of the first column’s slot that its styles cut, and nothing else', () => {
    const slot = [
      '    <template #name="{ row }">',
      '      <span class="name">',
      '        <template v-if="row.photo"><img :src="row.photo"></template>',
      '        <span class="name__text">{{ row.name }}</span>',
      '        <small class="name__preview">{{ row.last }}</small>',
      '      </span>',
      '    </template>',
      '    <template #status="{ row }"><span class="status">{{ row.status }}</span></template>',
    ].join('\n');
    const cuts = '.name__text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.name__preview, .status { text-overflow: ellipsis; }';
    const first = "  { key: 'name', label: 'Name', cell: 'name' },\n  { key: 'status', label: 'Status', cell: 'status' },";
    expect(cutFirstColumns(component(first, slot, cuts), 'Cut.vue')).toEqual([13]);
    expect(cutFirstColumns(component(first, slot, '.name__text { overflow-wrap: break-word; }'), 'Whole.vue')).toEqual([]);
    const statusFirst = "  { key: 'status', label: 'Status', cell: 'status' },\n  { key: 'name', label: 'Name', cell: 'name' },";
    expect(cutFirstColumns(component(statusFirst, slot, '.status { text-overflow: ellipsis; }'), 'Status.vue')).toEqual([17]);
    expect(cutFirstColumns(component(statusFirst, slot, '.name__text { text-overflow: ellipsis; }'), 'Second.vue')).toEqual([]);
  });

  it('none is left in base or the apps', async () => {
    const found = await findingsByApp(hubFrontends({ ui: false }), cutFirstColumns);
    expect(found, WHOLE).toEqual({});
  }, NO_CLOCK);
});
