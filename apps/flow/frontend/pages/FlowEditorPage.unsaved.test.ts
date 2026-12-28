// A saved automation left with changes not saved: Ionic keeps its page mounted under the screen opened over it («My
// apps», a link) and shows that same page when the automation is opened again. What «Discard changes» let go on the way
// out is gone by then: the editor's changes and what was typed in «Secrets» of a call (FLOW-F09, FLOW-F26).
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { itReleasesOnLeave, pageEnters, pageLeaving, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import type { Step } from '../operations/document';
import type { FlowOut } from '../operations/flows';
import { click, ionValue, mountFlow, settle } from '../__tests__/mount-flow';
import FlowEditor from '../components/FlowEditor.vue';
import { SAVED_FLOW } from '../__tests__/saved-flow';
import { fromFlow } from '../lib/document';
import { markSaved } from '../lib/justSaved';
import FlowEditorPage from './FlowEditorPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const CALL: Step = { id: 's1', kind: 'http', method: 'GET', url: 'https://example.com/', headers: {}, body: '', timeout: 10 };
const SECRETS = 'flow.secret.list';

/** The page of the saved automation `flow`, read. */
async function open(flow: FlowOut = SAVED_FLOW) {
  const m = await mountFlow(FlowEditorPage, {
    path: `/flow/automations/${flow.id}`,
    answers: { '/api/flow/catalog': [200, { events: [], actions: [] }], '/api/flow/flows/update': [200, flow] },
  });
  await m.live();
  await m.result('flow.flow.detail', flow);
  return m;
}

type Page = Awaited<ReturnType<typeof open>>;

const nameOf = (m: Page) => (m.find('flow-editor-name').element as HTMLElement & { value?: string }).value;
const holds = (m: Page) => unsavedOn(m.wrapper.findComponent(AppPage).element);

/** Leaves the page for `away` as Ionic does, and opens the automation again. */
async function leaveAndReturn(m: Page, away = '/tax/settings'): Promise<void> {
  const back = m.router.currentRoute.value.fullPath;
  await m.router.push(away);
  pageLeaving(m.wrapper);
  pageLeft(m.wrapper);
  await settle();
  await m.router.push(back);
  pageEnters(m.wrapper);
  await settle();
}

describe('FlowEditorPage: left with its changes discarded', () => {
  itReleasesOnLeave(async () => {
    const m = await open();
    return { ...m, change: () => ionValue(m.find('flow-editor-name').element, 'Big sale of the day', 'ionInput'), shown: () => nameOf(m) };
  }, 'an automation whose changes were discarded on the way out opens again as saved');

  itReleasesOnLeave(async () => {
    const m = await open({ ...SAVED_FLOW, steps: [CALL] });
    /** Opens the call when it is closed, and answers its secrets on the stream the page follows now. */
    const openCall = async () => {
      if (!m.wrapper.find('[data-testid=flow-http-secrets-s1]').exists()) await click(m.find('flow-step-open-s1').element);
      await m.reopen();
      await m.result(SECRETS, { rows: [], available: true });
    };
    await openCall();
    const typed = () => (m.find('flow-http-secrets-s1-name').element as HTMLElement & { value?: string }).value;
    return { ...m, change: () => ionValue(m.find('flow-http-secrets-s1-name').element, 'STRIPE_KEY', 'ionInput'), shown: typed, returned: openCall };
  }, 'a secret half typed in a call, discarded on the way out, is not there when the call is opened again');

  it('just created, what was typed while it was being created goes too: it opens again as saved, without «Saved.»', async () => {
    markSaved(SAVED_FLOW.id, { written: () => ({ ...fromFlow(SAVED_FLOW), name: 'Big sale of the day' }), failed: '', tested: false });
    const m = await open();
    const editor = () => m.wrapper.findComponent(FlowEditor);
    expect([nameOf(m), holds(m), editor().props('savedNow')]).toEqual(['Big sale of the day', true, true]);
    await leaveAndReturn(m);
    expect([nameOf(m), holds(m), editor().props('savedNow')]).toEqual(['Big sale', false, false]);
  });

  it('changes not saved stay when another automation opens over it: going to another automation asks nothing', async () => {
    const m = await open();
    await ionValue(m.find('flow-editor-name').element, 'Big sale of the day', 'ionInput');
    await leaveAndReturn(m, '/flow/automations/f2');
    expect([nameOf(m), holds(m)]).toEqual(['Big sale of the day', true]);
  });

  it('left for a new automation, which asks before, what was discarded goes too', async () => {
    const m = await open();
    await ionValue(m.find('flow-editor-name').element, 'Big sale of the day', 'ionInput');
    await leaveAndReturn(m, '/flow/automations/new');
    expect([nameOf(m), holds(m)]).toEqual(['Big sale', false]);
  });

  it('changed elsewhere while it was being edited: back on view it shows the automation as it is now', async () => {
    const m = await open();
    await ionValue(m.find('flow-editor-name').element, 'Big sale of the day', 'ionInput');
    await m.result('flow.flow.detail', { ...SAVED_FLOW, name: 'Summer sale', version: 2 }, {}, 2);
    expect(nameOf(m), 'what is being written is not overwritten').toBe('Big sale of the day');
    await leaveAndReturn(m);
    expect([nameOf(m), holds(m)]).toEqual(['Summer sale', false]);
  });

  it('a save on its way as the page is left: back on view, it shows the automation as that save left it', async () => {
    const m = await open();
    let answer!: (response: Response) => void;
    m.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await ionValue(m.find('flow-editor-name').element, 'Big sale of the day', 'ionInput');
    await click(m.find('flow-editor-save').element);
    await leaveAndReturn(m);
    const now = { ...SAVED_FLOW, name: 'Big sale of the day', version: 2 };
    answer(Response.json(now));
    await m.result('flow.flow.detail', now, {}, 2);
    expect([nameOf(m), holds(m)]).toEqual(['Big sale of the day', false]);
  });
});
