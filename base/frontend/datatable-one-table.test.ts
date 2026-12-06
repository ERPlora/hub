// The DataTable is one table in every size: there is no card view and no switch between list and cards. Its props,
// slot and events for cards are gone, and the typecheck does not see a prop a component no longer declares: a page
// that still passed one would hand it to the table's root element as a stray attribute. This guard reads the sources
// of base and of every app and finds what was only for cards.
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends, linesWhere, templateLinesWhere } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const ONE_TABLE =
  'the DataTable has no card view: drop its card props (views, default-view, card-title, card-title-column, card-icon, ' +
  'card-breakpoint, filterable), the #card slot, @view-change and @columns-change, a column’s cardIcon and the ' +
  '.data-table__card classes; what does not fit waits under its row';

const REMOVED_PROPS = new Set([
  'views',
  'default-view',
  'card-title',
  'card-title-column',
  'card-icon',
  'card-breakpoint',
  'filterable',
]);
const REMOVED_EVENTS = new Set(['view-change', 'columns-change']);

const OPENING_TAG = /<DataTable(?=[\s/>])/g;
const ATTRIBUTE = /(?<=\s)([^\s=/>"']+)(?:\s*=\s*(?:"[^"]*"|'[^']*'))?/g;
const CARD_SLOT = /(?:#|v-slot:)card(?=[\s=>]|$)/;
const CARD_CLASS = /\bdata-table__card/;

const kebab = (name: string): string => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

function removedAttribute(attribute: string): boolean {
  const [name] = attribute.split('.');
  const event = /^(?:@|v-on:)(.+)$/.exec(name);
  if (event) return REMOVED_EVENTS.has(kebab(event[1]));
  return REMOVED_PROPS.has(kebab(name.replace(/^(?::|v-bind:)/, '')));
}

/** Where the opening tag that starts at `from` ends: its `>`, outside the quotes of its attributes. */
function openingTagEnd(text: string, from: number): number {
  let quote: string | null = null;
  for (let index = from; index < text.length; index++) {
    const char = text[index];
    if (quote) {
      if (char === quote) quote = null;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === '>') {
      return index;
    }
  }
  return text.length;
}

/** The lines of the card attributes of each `<DataTable>` of a component. */
function cardAttributes(text: string): number[] {
  const lines: number[] = [];
  for (const opening of text.matchAll(OPENING_TAG)) {
    const start = opening.index;
    const tag = text.slice(start, openingTagEnd(text, start));
    for (const attribute of tag.matchAll(ATTRIBUTE)) {
      if (removedAttribute(attribute[1])) lines.push(text.slice(0, start + attribute.index).split('\n').length);
    }
  }
  return lines;
}

const namesCardIcon = (node: ts.Node): boolean =>
  (ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node)) &&
  (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
  node.name.text === 'cardIcon';

/** The lines of `text` (the file `name`) with something that was only for the DataTable's cards. */
export function cardLeftovers(text: string, name: string): number[] {
  const lines = [
    ...(name.endsWith('.vue') ? cardAttributes(text) : []),
    ...templateLinesWhere(text, name, (line) => CARD_SLOT.test(line)),
    ...linesWhere(text, name, namesCardIcon),
    ...text.split('\n').flatMap((line, index) => (CARD_CLASS.test(line) ? [index + 1] : [])),
  ];
  return [...new Set(lines)].sort((a, b) => a - b);
}

describe('guardrail: the DataTable is one table, with no card view', () => {
  it('finds the card props, slot, events, column icon and classes, and nothing else', () => {
    const component = (script: string, ...template: string[]) =>
      ['<script setup lang="ts">', script, '</script>', '<template>', ...template, '</template>'].join('\n');

    const cards = component(
      "const columns = [{ key: 'name', label: 'Name', cardIcon: 'ion:person' }];",
      '  <DataTable',
      '    :columns="columns"',
      '    views',
      '    :views="[\'table\', \'cards\']"',
      '    default-view="cards"',
      '    :card-title="(row) => row.name"',
      '    card-title-column="name"',
      '    :card-icon="() => \'ion:person\'"',
      '    :card-breakpoint="900"',
      '    filterable',
      '    @view-change="onView"',
      '    @columns-change="onColumns"',
      '  >',
      '    <template #card="{ row }">{{ row.name }}</template>',
      '  </DataTable>',
      '  <div class="data-table__card-meta" />',
    );
    expect(cardLeftovers(cards, 'Cards.vue')).toEqual([2, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20]);

    expect(cardLeftovers(component('', '  <DataTable :cardTitle="title" defaultView="cards" @viewChange="x" />'), 'Camel.vue')).toEqual([5]);

    const oneTable = component(
      "const columns = [{ key: 'name', label: 'Name', priority: 1, minWidth: '8rem' }];",
      '  <DataTable :columns="columns" :rows="rows" title="Views" @row-click="open">',
      '    <template #cell-name="{ row }">{{ row.name }}</template>',
      '  </DataTable>',
      '  <AgendaToolbar :views="views" card-title="x" />',
      '  <div class="ok-card-title" />',
    );
    expect(cardLeftovers(oneTable, 'OneTable.vue')).toEqual([]);

    expect(cardLeftovers("export const column = { key: 'a', label: 'A', cardIcon: 'ion:x' };", 'columns.ts')).toEqual([1]);
    expect(cardLeftovers("const cardIcon = 'ion:x';", 'notes.ts')).toEqual([]);
  });

  it('none is left in base or the apps', async () => {
    const found = await findingsByApp(hubFrontends({ ui: false }), cardLeftovers);
    expect(found, ONE_TABLE).toEqual({});
  }, NO_CLOCK);
});
