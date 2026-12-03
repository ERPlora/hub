// The page of a new automation (`/flow/automations/new`): blank, or the assistant's draft of the link
// (`?draft=`) with its name, trigger and steps; a draft no longer waiting says so. Once saved, the
// address becomes the automation's, on the same tab.
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import type { DraftOut } from '../operations/drafts';
import type { FlowOut } from '../operations/flows';
import { mountFlow, page, settle } from '../__tests__/mount-flow';
import FlowEditor from '../components/FlowEditor.vue';
import { takeSaved } from '../lib/justSaved';
import NewFlowPage from './NewFlowPage.vue';

const DRAFT = {
  id: 'd1',
  name: 'Call who did not come',
  definition: { trigger: { kind: 'event', event: 'appointment.appointment.marked_no_show' }, steps: [{ id: 's1', kind: 'delay', seconds: 60 }] },
  notes: ['I guessed.'],
  status: 'pending',
} as unknown as DraftOut;

async function setup(path: string) {
  const m = await mountFlow(NewFlowPage, { path, answers: { '/api/flow/catalog': [200, { events: [], actions: [] }] } });
  // Only a draft is followed live; a blank automation opens no stream.
  if (path.includes('draft=')) await m.live();
  return m;
}

describe('NewFlowPage', () => {
  it("follows the business's clock for the moments its editor says (hub#687)", async () => {
    const m = await mountFlow(NewFlowPage, { path: '/flow/automations/new', answers: { '/api/flow/catalog': [200, { events: [], actions: [] }] } });
    await m.live();
    expect(m.params('base.business.get')).toEqual([{}]);
  });

  it('a blank automation', async () => {
    const m = await setup('/flow/automations/new');
    await settle();
    const editor = m.wrapper.findComponent(FlowEditor);
    expect(editor.props()).toMatchObject({ flow: null, draft: null });
    expect(editor.props('initial')).toEqual({ name: '', enabled: false, trigger: { kind: 'manual' }, steps: [] });
  });

  it("the bar's Back asks the editor's leave guard first (useLeaveGuard), and with nothing written it goes", async () => {
    const m = await setup('/flow/automations/new');
    await settle();
    const beforeBack = m.wrapper.findComponent(AppPage).props('beforeBack') as () => Promise<boolean>;
    expect(await beforeBack()).toBe(true);
  });

  it('the assistant’s draft of the link, paused', async () => {
    const m = await setup('/flow/automations/new?draft=d1');
    expect(m.params('flow.draft.list')).toEqual([{ limit: 100 }]);
    // Until the draft is in, «Loading…» read out as a status, the one LoadingNote of flow (hub#969).
    expect(m.find('flow-new-loading').text()).toBe('Loading…');
    expect(m.find('flow-new-loading').attributes('role')).toBe('status');
    await m.result('flow.draft.list', page([DRAFT], 1, 100));
    const editor = m.wrapper.findComponent(FlowEditor);
    expect(editor.props('draft')).toEqual(DRAFT);
    expect(editor.props('initial')).toEqual({
      name: 'Call who did not come',
      enabled: false,
      trigger: { kind: 'event', event: 'appointment.appointment.marked_no_show' },
      steps: [{ id: 's1', kind: 'delay', seconds: 60 }],
    });
  });

  it('a draft no longer waiting says so', async () => {
    const m = await setup('/flow/automations/new?draft=d9');
    await m.result('flow.draft.list', page([DRAFT], 1, 100));
    expect(m.find('flow-draft-gone').text()).toBe('That draft is no longer waiting.');
  });

  it('once saved, the address is the automation’s', async () => {
    const m = await setup('/flow/automations/new');
    await settle();
    m.wrapper.findComponent(FlowEditor).vm.$emit('saved', { id: 'f9' } as FlowOut);
    await settle();
    expect(m.router.currentRoute.value.fullPath).toBe('/flow/automations/f9');
    expect(takeSaved('f9')).toBe(true);
  });
});
