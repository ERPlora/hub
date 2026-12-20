// Closing a window with something typed or chosen and not saved asks «Discard changes?» first: a tap outside, Escape,
// the «×», «Cancel» and Android's Back. A window asks through the `canDismiss` its guard gives back (useUnsavedForm,
// useUnsavedFormOnOpen or its own). This guard reads the components of base, of each app and of the shared `ui`, and
// every window in them: a FormModal, an `ion-modal`, and any component that is itself a window (its outermost element
// is one and what is put in it goes inside, as the till's sheet), found in the frontends, not listed by hand: the
// till's sheets went unread while only FormModal was (hub#3933). A window with a field (a text box, a control the guard
// knows by name or anything bound with `v-model`; not a search, a view or a window opened from it) hands it a
// can-dismiss; a FormModal without a submit only filters what it shows. So a new window that forgets is caught before
// anyone loses what they typed. Only the windows listed in KEEPS_NOTHING_UNSAVED, by file and why, lose nothing on
// closing; an entry whose file no longer has such a window fails, and none goes in to let a window lose what it holds.
import { basename } from 'node:path';

import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const ASK_IT = 'a window that sends what the person fills in asks «Discard changes?» before it closes with it unsaved: hand it a can-dismiss (useUnsavedFormOnOpen)';

/** The windows every frontend knows: the ones of `ui` and Ionic's; `windowTags` adds the components that are one. */
const WINDOWS = ['FormModal', 'ion-modal', 'IonModal'];
const FIELD =
  /^(ion-input|ion-textarea|ion-select|ion-toggle|ion-checkbox|ion-radio-group|ion-range|MoneyInput|DecimalInput|DateField|TimeField|DateTimeField|ColorInput|Combo|QuantityStepper|ChoiceGroup|textarea|input)$/;
/** A search box, a view switch: they only change what the window shows. */
const BROWSES = /^(ion-searchbar|IonSearchbar|ion-segment|IonSegment)$|Tabs$/;
/** What a `v-model:<name>` binds that is not a value filled in: a window, a search, which part shows, a field's report. */
const NOT_FILLED = new Set(['open', 'search', 'term', 'tab', 'view', 'empty']);
const MODEL = /(?:^|\s)v-model(?::([\w-]+))?(?:\.[\w.]+)?="/g;
const ELEMENT = /<([A-Za-z][\w-]*)\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
const ASKS = /(^|\s)(:?can-dismiss|readonly)\b/;
const OUTERMOST = /<template\b[^>]*>\s*(?:<!--[\s\S]*?-->\s*)*<([A-Za-z][\w-]*)/;
const DEFAULT_SLOT = /<slot\b(?![^>]*\bname=)[^>]*>/;

const KEEPS_NOTHING_UNSAVED: Record<string, string> = {
  'packages/ui/src/components/ConfirmDialog/ConfirmDialog.vue': 'it is the question itself: closing it answers no',
  'packages/ui/src/components/ReportProblemModal/ReportProblemModal.vue': 'what was typed stays for when it opens again',
  'apps/online_order/frontend/components/DishSheet.vue': 'a customer picks a dish: closing it picks nothing, as in every ordering app',
  'apps/online_order/frontend/components/BasketSheet.vue': 'the basket stays as it is when its sheet closes',
  'apps/expense/frontend/components/StatementImportModal.vue': 'a preview of a file: closing it imports nothing, and the file is picked again',
  'packages/ui/src/components/DataTable/DataTableColumnsModal.vue': 'each column picked applies to the table at once',
};

/** The windows among `sources` (`[file, text]`): the known ones and every component whose outermost element is a window
 *  and which puts what it is given (its default slot) inside it, also through another such component. */
export function windowTags(sources: [string, string][]): Set<string> {
  const tags = new Set(WINDOWS);
  for (let grew = true; grew; ) {
    grew = false;
    for (const [file, text] of sources) {
      const tag = basename(file, '.vue');
      if (!file.endsWith('.vue') || tags.has(tag) || !tags.has(OUTERMOST.exec(text)?.[1] ?? '') || !DEFAULT_SLOT.test(text)) continue;
      tags.add(tag);
      grew = true;
    }
  }
  return tags;
}

/** Whether the element `tag` with `attributes` takes what the person fills in. */
function isField(tag: string, attributes: string): boolean {
  if (BROWSES.test(tag) || /\stype="(search|hidden)"/.test(attributes)) return false;
  return FIELD.test(tag) || [...attributes.matchAll(MODEL)].some(([, name]) => !name || !NOT_FILLED.has(name));
}

const windowsOf = (tags: Set<string>) => new RegExp(`<(${[...tags].join('|')})\\b((?:"[^"]*"|[^>"])*)>([\\s\\S]*?)<\\/\\1>`, 'g');

/** The lines of the windows of a component that hold fields and do not ask before closing; `tags` are the windows. */
export function windowsThatDoNotAsk(text: string, name: string, tags: Set<string> = new Set(WINDOWS)): number[] {
  if (!name.endsWith('.vue')) return [];
  return [...text.matchAll(windowsOf(tags))]
    .filter(([, tag, attributes, body]) => (tag !== 'FormModal' || /@submit\b/.test(attributes)) && !ASKS.test(attributes))
    .filter(([, , , body]) => [...body.matchAll(ELEMENT)].some(([, tag, attributes]) => isField(tag, attributes)))
    .map((window) => text.slice(0, window.index).split('\n').length);
}

/** The sources of the frontends, read once, and the windows among them. */
async function hubWindows(): Promise<Set<string>> {
  const sources: [string, string][] = [];
  await findingsByApp(hubFrontends({ ui: true }), (text, file) => {
    sources.push([file, text]);
    return [];
  });
  return windowTags(sources);
}

const unlisted =
  (tags: Set<string>) =>
  (text: string, name: string): number[] =>
    Object.keys(KEEPS_NOTHING_UNSAVED).some((kept) => name.endsWith(kept)) ? [] : windowsThatDoNotAsk(text, name, tags);

describe('guardrail: every window that sends what the person fills in asks before it closes with it unsaved', () => {
  const window = (attributes: string, ...body: string[]) =>
    ['<template>', `  <FormModal ${attributes}>`, ...body, '  </FormModal>', '</template>'].join('\n');
  const NAME = '    <ion-input :value="name" />';

  it('finds a window with fields and a submit that does not hand its FormModal a can-dismiss', () => {
    expect(windowsThatDoNotAsk(window('v-model:open="open" @submit="save"', NAME), 'Rename.vue')).toEqual([2]);
    expect(windowsThatDoNotAsk(window('v-model:open="open" :title="a > b ? x : y" @submit="save"', '    <DateField v-model="day" />'), 'Day.vue')).toEqual([2]);
  });

  it('lets be a window that asks, one that only reads and one without fields', () => {
    expect(windowsThatDoNotAsk(window('v-model:open="open" :can-dismiss="mayClose" @submit="save"', NAME), 'Asks.vue')).toEqual([]);
    expect(windowsThatDoNotAsk(window('v-model:open="open" readonly', NAME), 'Reads.vue')).toEqual([]);
    expect(windowsThatDoNotAsk(window('v-model:open="open" @submit="remove"', '    <p>{{ name }}</p>'), 'Question.vue')).toEqual([]);
    expect(windowsThatDoNotAsk(window('v-model:open="open"', NAME), 'Filter.vue')).toEqual([]);
  });

  const sheet = (attributes: string, ...body: string[]) =>
    ['<template>', `  <PosSheet ${attributes}>`, ...body, '  </PosSheet>', '</template>'].join('\n');
  const OURS = new Set(['FormModal', 'ion-modal', 'IonModal', 'PosSheet']);
  const REASON = '    <textarea v-model="reason" />';

  it('reads every window, also a sheet of its own made of an ion-modal, without a submit', () => {
    expect(windowsThatDoNotAsk(sheet('v-model:open="open" testid="void"', REASON), 'Void.vue', OURS)).toEqual([2]);
    expect(windowsThatDoNotAsk(sheet('v-model:open="open" :can-dismiss="canDismiss"', REASON), 'Asks.vue', OURS)).toEqual([]);
    const modal = ['<template>', '  <ion-modal :is-open="open">', '    <input :value="name" @input="name = read($event)">', '  </ion-modal>', '</template>'].join('\n');
    expect(windowsThatDoNotAsk(modal, 'Own.vue', OURS)).toEqual([2]);
  });

  it('a field is a text box or any control bound with v-model, a keypad too; not a search, a view or the window', () => {
    expect(windowsThatDoNotAsk(sheet('v-model:open="open"', '    <PosNumpad v-model="typed" />'), 'Price.vue', OURS)).toEqual([2]);
    const note = '    <textarea :value="reason" @input="reason = read($event)" />';
    expect(windowsThatDoNotAsk(window('v-model:open="open" @submit="save"', note), 'Note.vue', OURS)).toEqual([2]);
    const browses = [
      '    <ion-searchbar v-model="query" />',
      '    <input v-model="query" type="search">',
      '    <ViewTabs v-model="view" />',
      '    <FloorZoneTabs v-model="zone" />',
      '    <CustomerPicker v-model:term="term" />',
      '    <SubSheet v-model:open="more" />',
    ];
    expect(windowsThatDoNotAsk(sheet('v-model:open="open"', ...browses), 'Pick.vue', OURS)).toEqual([]);
  });

  it('finds the components that are a window, also through another, and not one that only opens one', () => {
    const tags = windowTags([
      ['ui/Sheet.vue', '<template>\n  <ion-modal :is-open="open"><slot /></ion-modal>\n</template>'],
      ['sale/PosSheet.vue', '<template>\n  <!-- the till -->\n  <Sheet v-model:open="open"><div><slot /></div><slot name="foot" /></Sheet>\n</template>'],
      ['sale/Void.vue', '<template>\n  <PosSheet v-model:open="open"><textarea v-model="reason" /></PosSheet>\n</template>'],
      ['sale/Page.vue', '<template>\n  <div><Void v-model:open="voiding" /><slot /></div>\n</template>'],
      ['sale/Named.vue', '<template>\n  <ion-modal :is-open="open"><slot name="body" /></ion-modal>\n</template>'],
    ]);
    expect([...tags].sort()).toEqual(['FormModal', 'IonModal', 'PosSheet', 'Sheet', 'ion-modal']);
  });

  it('the till’s sheet and the shared windows are among the hub’s windows', async () => {
    const tags = await hubWindows();
    expect(['PosSheet', 'ConfirmDialog', 'SheetModal'].filter((tag) => !tags.has(tag))).toEqual([]);
  }, NO_CLOCK);

  it('every window that keeps nothing unsaved still is one', async () => {
    const tags = await hubWindows();
    const found = await findingsByApp(hubFrontends({ ui: true }), (text, name) => windowsThatDoNotAsk(text, name, tags));
    const files = Object.values(found).flat().map((where) => where.split(':')[0]);
    expect(Object.keys(KEEPS_NOTHING_UNSAVED).filter((kept) => !files.includes(kept))).toEqual([]);
  }, NO_CLOCK);

  it('none is left in base, the apps or @erplora/ui', async () => {
    expect(await findingsByApp(hubFrontends({ ui: true }), unlisted(await hubWindows())), ASK_IT).toEqual({});
  }, NO_CLOCK);
});
