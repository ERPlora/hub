// The page of a saved automation (`/flow/automations/:id`): follows it live and opens the editor on the
// tab of the link; one that does not exist says so.
import { CopyLinkButton } from '@erplora/ui/components';
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import type { FlowOut } from '../../../../frontend/generated/operation-types/flow';
import { click, errorFrame, mountFlow, settle } from '../__tests__/mount-flow';
import FlowEditor from '../components/FlowEditor.vue';
import { fromFlow } from '../lib/document';
import { markSaved } from '../lib/justSaved';
import FlowEditorPage from './FlowEditorPage.vue';

const FLOW = { id: 'f1', name: 'Big sale', enabled: false, trigger: { kind: 'manual' }, steps: [], grants: [], missing_grants: [], required_grants: [] } as unknown as FlowOut;

async function setup(path = '/flow/automations/f1?tab=permissions') {
  const m = await mountFlow(FlowEditorPage, { path, answers: { '/api/flow/catalog': [200, { events: [], actions: [] }] } });
  const call = await m.live();
  return { ...m, call };
}

describe('FlowEditorPage', () => {
  it("says when an automation starts once on the business's clock (hub#687)", async () => {
    const s = await setup('/flow/automations/f1');
    await s.result('flow.flow.detail', { ...FLOW, trigger: { kind: 'at', at: '2026-11-02T10:00:00+01:00' } });
    await s.result('base.business.get', { currency: 'EUR', currency_decimals: 2, timezone: 'Asia/Tokyo' });
    expect(s.wrapper.text()).toContain('Nov 2, 2026, 6:00 PM');
  });

  it('follows the automation of the link and opens the editor on its tab', async () => {
    const s = await setup();
    expect(s.params('flow.flow.detail')).toEqual([{ id: 'f1' }]);
    // «Loading…» read out as a status, the one LoadingNote of flow (hub#969).
    expect(s.find('flow-editor-loading').text()).toBe('Loading…');
    expect(s.find('flow-editor-loading').attributes('role')).toBe('status');
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Automations');
    await s.result('flow.flow.detail', FLOW);
    const editor = s.wrapper.findComponent(FlowEditor);
    expect(editor.props()).toMatchObject({ flow: FLOW, tab: 'permissions', draft: null });
    expect(editor.props('initial')).toEqual({ name: 'Big sale', enabled: false, trigger: { kind: 'manual' }, steps: [] });
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Big sale');
  });

  it('just created, it opens saying «Saved.», once (FLOW-F09)', async () => {
    markSaved('f1', { written: () => null, failed: '', tested: false });
    const s = await setup();
    await s.result('flow.flow.detail', FLOW);
    expect(s.wrapper.findComponent(FlowEditor).props('savedNow')).toBe(true);
    const again = await setup();
    await again.result('flow.flow.detail', FLOW);
    expect(again.wrapper.findComponent(FlowEditor).props('savedNow')).toBe(false);
  });

  it('just created, it opens with what was typed while it was being created, not saved yet', async () => {
    markSaved('f1', { written: () => ({ ...fromFlow(FLOW), name: 'Big sale of the day' }), failed: '', tested: false });
    const s = await setup();
    await s.result('flow.flow.detail', FLOW);
    expect((s.find('flow-editor-name').element as HTMLElement & { value?: string }).value).toBe('Big sale of the day');
    expect(unsavedOn(s.wrapper.findComponent(AppPage).element)).toBe(true);
  });

  it('created but not turned on, it opens saying why, and «Save» turns that same one on', async () => {
    markSaved('f1', { written: () => ({ ...fromFlow(FLOW), enabled: true }), failed: 'You cannot turn it on.', tested: false });
    const s = await setup('/flow/automations/f1');
    await s.result('flow.flow.detail', FLOW);
    expect(s.find('flow-editor-error').text()).toBe('You cannot turn it on.');
    s.answerBy({ '/api/flow/flows/update': [200, FLOW], '/api/flow/flows/set_enabled': [200, { ...FLOW, enabled: true }] });
    const before = s.sent().length;
    await click(s.find('flow-editor-save').element);
    await settle();
    expect(s.sent().slice(before).map((call) => [call.path, (call.body as { id: string }).id])).toEqual([
      ['/api/flow/flows/update', 'f1'],
      ['/api/flow/flows/set_enabled', 'f1'],
    ]);
    expect(s.wrapper.find('[data-testid=flow-editor-error]').exists()).toBe(false);
    expect(s.find('flow-editor-notice').text()).toBe('Saved.');
  });

  it('one saved without a name is called untitled in the bar', async () => {
    const s = await setup();
    await s.result('flow.flow.detail', { ...FLOW, name: '' });
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Untitled automation');
  });

  it('one that does not exist says so', async () => {
    const s = await setup('/flow/automations/f9');
    s.call.push(errorFrame(s.subId('flow.flow.detail'), 'not_found'));
    await settle();
    expect(s.find('flow-editor-missing').text()).toContain('That automation does not exist in this business.');
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Automations');
  });

  it('the automation carries «Copy link» in the bar once it is read: it is at its own address', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
    await s.result('flow.flow.detail', FLOW);
    expect(s.wrapper.findComponent(AppPage).findComponent(CopyLinkButton).attributes('data-testid')).toBe('flow-editor-copy-link');
    const missing = await setup('/flow/automations/f9');
    missing.call.push(errorFrame(missing.subId('flow.flow.detail'), 'not_found'));
    await settle();
    expect(missing.wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
  });
});
