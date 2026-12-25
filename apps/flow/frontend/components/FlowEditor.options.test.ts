// The options of a step as the editor keeps and saves them (WORKBOOK FLOW-F25): unticked, «Only if…» and «If it fails,
// carry on» leave the step, on screen and in what «Save» sends.
import { expect, it } from 'vitest';

import type { FlowOut } from '../operations/flows';
import type { Step } from '../operations/document';
import { click, ionChecked, mountFlow, settle } from '../__tests__/mount-flow';
import { fromFlow } from '../lib/document';
import FlowEditor from './FlowEditor.vue';

const CALL: Step = { id: 's1', kind: 'http', method: 'GET', url: 'https://example.com/', headers: {}, body: '', timeout: 10 };
const FLOW = { id: 'f1', name: 'Ping', enabled: false, trigger: { kind: 'manual' }, grants: [], missing_grants: [], required_grants: [], version: 1, last_run: null };

/** The editor of a saved automation with the call `step`, open. */
async function editing(step: Step) {
  const flow = { ...FLOW, steps: [step] } as unknown as FlowOut;
  const m = await mountFlow(FlowEditor, {
    props: { tab: 'steps', draft: null, flow, initial: fromFlow(flow) },
    answers: { '/api/flow/catalog': [200, { off_apps: [], events: [], actions: [] }], '/api/flow/flows/update': [200, flow] },
  });
  await settle();
  await click(m.find('flow-step-open-s1').element);
  /** The steps «Save» sends. */
  const saved = async () => {
    await click(m.find('flow-editor-save').element);
    await settle();
    return (m.sent().find((call) => call.path === '/api/flow/flows/update')?.body as { steps: Step[] }).steps;
  };
  return { ...m, saved };
}

it('«Only if…» unticked takes its conditions away and is not saved', async () => {
  const m = await editing({ ...CALL, run_if: { 'input.total': { gt: 1 } } });
  await ionChecked(m.find('flow-step-runif-s1').element, false);
  expect(m.find('flow-step-runif-hint-s1').exists()).toBe(false);
  expect(m.find('flow-step-runif-cond-s1-row-0').exists()).toBe(false);
  expect(await m.saved()).toEqual([CALL]);
});

it('«If it fails, carry on» unticked is not saved', async () => {
  const m = await editing({ ...CALL, on_error: 'continue' });
  await ionChecked(m.find('flow-step-onerror-s1').element, false);
  expect(m.find('flow-step-onerror-hint-s1').exists()).toBe(false);
  expect(await m.saved()).toEqual([CALL]);
});
