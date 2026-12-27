// The answer of a new table lost on its way (TABLE-F02), from the plan's «+» and from Tables: with no number typed the
// server gives it the first free one, so pressing «Add table» again left two tables. The window says that it could not
// be confirmed, and pressing again is the same attempt, which the server answers with the table it had made.
import type { Component } from 'vue';
import { describe } from 'vitest';

import { itAnswersALostWrite, pressedWithTheAnswerLost } from '../../../../base/frontend/__tests__/attempts';
import { click, ionValue, mountTable, settle } from '../__tests__/mount-table';
import { tableRow, zoneRow } from '../__tests__/tables';
import AddModal from './AddModal.vue';
import TableFormModal from './TableFormModal.vue';

const SAID = {
  en: 'We couldn’t confirm whether the table was added. Adding it again won’t create it twice.',
  es: 'No hemos podido confirmar si la mesa se añadió. Si vuelves a añadirla no se duplicará.',
};

interface Window {
  component: Component;
  props: Record<string, unknown>;
  testid: string;
  number: string;
  submit: string;
}

const lostOnce = (window: Window) => async (locale: 'en' | 'es' = 'en') => {
  const m = await mountTable(window.component, { props: { open: false, ...window.props }, locale });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`${window.testid}-${name}`) as HTMLElement;
  return pressedWithTheAnswerLost(m, {
    fill: async () => {},
    press: () => click(field(window.submit)),
    change: () => ionValue(field(window.number), 'S1', 'ionInput'),
    error: () => m.inDoc(`${window.testid}-error`)?.textContent?.trim(),
    posts: () => m.sent().filter((call) => call.path === '/api/table/tables'),
  });
};

describe.each<Window & { name: string }>([
  { name: 'the plan’s «+»', component: AddModal, props: { zoneId: 'z1' }, testid: 'table-add', number: 'table-number', submit: 'table-submit' },
  { name: 'Tables', component: TableFormModal, props: { table: null, zones: [zoneRow()] }, testid: 'table-form', number: 'number', submit: 'submit' },
])('a new table from $name whose answer is lost on its way', (window) => {
  itAnswersALostWrite({
    said: SAID,
    key: /^table-[0-9a-f-]{36}$/,
    made: [201, tableRow()],
    reused: 'table.attempt_key_reused',
    lostOnce: lostOnce(window),
  });
});
