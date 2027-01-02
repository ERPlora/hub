// «You have not tried it yet» (FLOW-F14): said of an automation that is on, only while it has never run and «Try it»
// has not been opened. A run in its History is the proof that it was tried, also after leaving and coming back.
import { describe, expect, it } from 'vitest';

import { click, mountFlow, settle } from '../__tests__/mount-flow';
import { SAVED_FLOW } from '../__tests__/saved-flow';
import { fromFlow } from '../lib/document';
import type { FlowOut } from '../../../../frontend/generated/operation-types/flow';
import FlowEditor from './FlowEditor.vue';

const NOT_TRIED = 'You have not tried it yet: open Try it to see what it would do.';
const ON: FlowOut = { ...SAVED_FLOW, enabled: true, state: 'active', grants: ['task.task.create'], missing_grants: [] };
const RAN: FlowOut = { ...ON, last_run: { id: 'r1', status: 'succeeded', started_at: '2026-12-25T11:46:00+01:00' } };
const TRIED = { sample: { found: false, event: '', at: null, payload: {}, amounts: {} }, starts: true, trigger_failed: [], steps: [] };

async function open(flow: FlowOut) {
  const s = await mountFlow(FlowEditor, {
    props: { flow, initial: fromFlow(flow), tab: 'steps', draft: null },
    answers: { '/api/flow/catalog': [200, { events: [], actions: [], off_apps: [] }], '/api/flow/flows/test': [200, TRIED] },
  });
  await settle();
  const warning = () => (s.find('flow-editor-warning').exists() ? s.find('flow-editor-warning').text() : '');
  return { ...s, warning };
}

describe('FlowEditor: whether it says it was not tried', () => {
  it('says so of one that is on, has never run and whose «Try it» was not opened', async () => {
    const s = await open(ON);
    expect(s.warning()).toBe(NOT_TRIED);
  });

  it('opening «Try it» takes it away', async () => {
    const s = await open(ON);
    await click(s.find('flow-editor-test').element);
    await settle();
    expect(s.warning()).toBe('');
  });

  it('opened again after it ran, it does not say so', async () => {
    const s = await open(RAN);
    expect(s.warning()).toBe('');
  });

  it('a run that comes in while it is open takes it away', async () => {
    const s = await open(ON);
    await s.wrapper.setProps({ flow: RAN });
    await settle();
    expect(s.warning()).toBe('');
  });
});
