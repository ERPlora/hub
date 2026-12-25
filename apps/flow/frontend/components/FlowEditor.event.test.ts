// The editor of an automation that starts on an event which has not happened in this business yet (WORKBOOK FLOW-F10,
// F11): a business that has not charged a sale starts one on «a sale is charged» (hub#4342).
import { expect, it } from 'vitest';

import { click, mountFlow, saleCharged, settle } from '../__tests__/mount-flow';
import { emptyDocument } from '../lib/document';
import FlowEditor from './FlowEditor.vue';

const CHARGED = saleCharged();

it('«Only when…» and «Which data?» say so, instead of asking to choose what is already chosen', async () => {
  const s = await mountFlow(FlowEditor, {
    props: { tab: 'steps', draft: null, flow: null, initial: { ...emptyDocument(), trigger: { kind: 'event', event: CHARGED.name } } },
    answers: {
      '/api/flow/catalog': [200, { off_apps: [], events: [CHARGED], actions: [] }],
      '/api/flow/events/sample': [200, { found: false, event: CHARGED.name, at: null, payload: {}, amounts: {} }],
    },
  });
  await settle();
  await click(s.find('flow-trigger-open').element);
  await click(s.find('flow-trigger-filter-add').element);
  expect(s.find('flow-trigger-filter-not-yet').exists()).toBe(true);
  await click(s.find('flow-trigger-filter-insert-0').element);
  await settle();
  expect(s.find('flow-picker-not-yet').exists()).toBe(true);
  expect(s.find('flow-picker-none').exists()).toBe(false);
});
