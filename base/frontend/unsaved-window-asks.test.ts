// Closing a window with something typed or chosen and not saved asks «Discard changes?» first: a tap outside, Escape,
// the «×», «Cancel» and Android's Back. A FormModal asks through the `canDismiss` its window hands it (useUnsavedForm,
// useUnsavedFormOnOpen or its own). This guard reads the components of base, of each app and of the shared `ui`: every
// FormModal that sends what the person fills in (it has a submit and fields) hands it one, so a new window that forgets
// is caught before anyone loses what they typed. Only the windows listed in KEEPS_NOTHING_UNSAVED, by file and why, lose
// nothing on closing; the list only shrinks: an entry whose file no longer has such a window fails too.
import { describe, expect, it } from 'vitest';

import { findingsByApp, hubFrontends } from './__tests__/frontend-sources';
import { NO_CLOCK } from '../../vitest.load';

const ASK_IT = 'a window that sends what the person fills in asks «Discard changes?» before it closes with it unsaved: hand its FormModal a can-dismiss (useUnsavedFormOnOpen)';

const WINDOW = /<FormModal\b((?:"[^"]*"|[^>"])*)>([\s\S]*?)<\/FormModal>/g;
const FIELD =
  /<(ion-input|ion-textarea|ion-select|ion-toggle|ion-checkbox|ion-radio-group|ion-range|MoneyInput|DecimalInput|DateField|TimeField|DateTimeField|ColorInput|Combo|QuantityStepper|ChoiceGroup)\b/;
const ASKS = /(^|\s)(:?can-dismiss|readonly)\b/;

const KEEPS_NOTHING_UNSAVED: Record<string, string> = {
  'packages/ui/src/components/ConfirmDialog/ConfirmDialog.vue': 'it is the question itself: closing it answers no',
  'packages/ui/src/components/ReportProblemModal/ReportProblemModal.vue': 'what was typed stays for when it opens again',
  'apps/online_order/frontend/components/DishSheet.vue': 'a customer picks a dish: closing it picks nothing, as in every ordering app',
  'apps/online_order/frontend/components/BasketSheet.vue': 'the basket stays as it is when its sheet closes',
  'apps/expense/frontend/components/StatementImportModal.vue': 'a preview of a file: closing it imports nothing, and the file is picked again',
};

/** The lines of the FormModals of a component that send fields and do not ask before closing. */
export function windowsThatDoNotAsk(text: string, name: string): number[] {
  if (!name.endsWith('.vue')) return [];
  return [...text.matchAll(WINDOW)]
    .filter(([, attributes, body]) => /@submit\b/.test(attributes) && !ASKS.test(attributes) && FIELD.test(body))
    .map((window) => text.slice(0, window.index).split('\n').length);
}

const unlisted = (text: string, name: string): number[] =>
  Object.keys(KEEPS_NOTHING_UNSAVED).some((kept) => name.endsWith(kept)) ? [] : windowsThatDoNotAsk(text, name);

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

  it('every window that keeps nothing unsaved still is one', async () => {
    const found = await findingsByApp(hubFrontends({ ui: true }), windowsThatDoNotAsk);
    const files = Object.values(found).flat().map((where) => where.split(':')[0]);
    expect(Object.keys(KEEPS_NOTHING_UNSAVED).filter((kept) => !files.includes(kept))).toEqual([]);
  }, NO_CLOCK);

  it('none is left in base, the apps or @erplora/ui', async () => {
    expect(await findingsByApp(hubFrontends({ ui: true }), unlisted), ASK_IT).toEqual({});
  }, NO_CLOCK);
});
