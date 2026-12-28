// «You have not tried it yet» (FLOW-F14) counts «Try it» opened in this visit. A new automation saved for the first time
// goes on in its own page (`/flow/automations/<id>`), and «Try it» opened before that first «Save» still counts there.
import { describe, expect, it } from 'vitest';

import type { DraftOut } from '../operations/drafts';
import type { FlowOut } from '../operations/flows';
import { click, ionChecked, ionValue, mountFlow, page, settle } from '../__tests__/mount-flow';
import { SAVED_FLOW } from '../__tests__/saved-flow';
import FlowEditorPage from './FlowEditorPage.vue';
import NewFlowPage from './NewFlowPage.vue';

const NOT_TRIED = 'You have not tried it yet: open Try it to see what it would do.';
const CREATED: FlowOut = { ...SAVED_FLOW, id: 'f9', steps: [], grants: [], required_grants: [], missing_grants: [] };
const ON: FlowOut = { ...CREATED, enabled: true, state: 'active' };
const TRIED = { sample: { found: false, event: '', at: null, payload: {}, amounts: {} }, starts: true, trigger_failed: [], steps: [] };
const DRAFT = { id: 'd1', name: 'Wait a little', definition: { trigger: { kind: 'manual' }, steps: [] }, notes: [], status: 'pending' } as unknown as DraftOut;

/** A new automation (blank, or the assistant's draft with `?draft=d1`) turned on and saved from «Steps», with «Try it»
 *  opened first when `tried`; then its own page, as it opens. */
async function savedOn(tried: boolean, path = '/flow/automations/new') {
  const created = await mountFlow(NewFlowPage, {
    path,
    answers: {
      '/api/flow/catalog': [200, { events: [], actions: [], off_apps: [] }],
      '/api/flow/flows/test': [200, TRIED],
      '/api/flow/flows': [201, CREATED],
      '/api/flow/flows/set_enabled': [200, ON],
    },
  });
  if (path.includes('draft=')) {
    await created.live();
    await created.result('flow.draft.list', page([DRAFT], 1, 100));
  }
  await settle();
  if (tried) await click(created.find('flow-editor-test').element);
  await ionValue(created.find('flow-editor-tabs').element, 'steps');
  await ionChecked(created.find('flow-editor-enabled').element, true);
  await click(created.find('flow-editor-save').element);
  await settle();
  expect(created.router.currentRoute.value.fullPath).toBe('/flow/automations/f9');
  return openOwn();
}

/** The automation's own page as it opens: the notice and the warning it shows. */
async function openOwn() {
  const own = await mountFlow(FlowEditorPage, { path: '/flow/automations/f9', answers: { '/api/flow/catalog': [200, { events: [], actions: [], off_apps: [] }] } });
  await own.live();
  await own.result('flow.flow.detail', ON);
  await settle();
  const shown = (testid: string) => own.wrapper.find(`[data-testid=${testid}]`);
  return { notice: shown('flow-editor-notice').exists() ? shown('flow-editor-notice').text() : '', warning: shown('flow-editor-warning').exists() ? shown('flow-editor-warning').text() : '' };
}

describe('NewFlowPage: «Try it» opened before the first «Save»', () => {
  it('still counts on the page of the automation it saved', async () => {
    expect(await savedOn(true)).toEqual({ notice: 'Saved.', warning: '' });
  });

  it('also with the assistant’s draft', async () => {
    expect(await savedOn(true, '/flow/automations/new?draft=d1')).toEqual({ notice: 'Saved.', warning: '' });
  });

  it('opened again later, another visit, it says so again while it has never run', async () => {
    await savedOn(true);
    expect(await openOwn()).toEqual({ notice: '', warning: NOT_TRIED });
  });

  it('not opened, that page says it was not tried', async () => {
    expect(await savedOn(false)).toEqual({ notice: 'Saved.', warning: NOT_TRIED });
  });
});
