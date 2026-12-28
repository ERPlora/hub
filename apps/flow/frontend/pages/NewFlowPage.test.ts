// The page of a new automation (`/flow/automations/new`): blank, or the assistant's draft of the link
// (`?draft=`) with its name, trigger and steps; a draft no longer waiting says so. Once saved, the
// address becomes the automation's, on the same tab.
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itReleasesOnLeave, pageEnters, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import type { DraftOut } from '../operations/drafts';
import type { FlowOut } from '../operations/flows';
import { click, ionChecked, ionValue, mountFlow, page, settle } from '../__tests__/mount-flow';
import FlowEditor from '../components/FlowEditor.vue';
import { SAVED_FLOW } from '../__tests__/saved-flow';
import { emptyDocument } from '../lib/document';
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
    m.wrapper.findComponent(FlowEditor).vm.$emit('saved', { id: 'f9' } as FlowOut, { written: () => ({ ...emptyDocument(), name: 'Typed meanwhile' }), failed: '', tested: false });
    await settle();
    expect(m.router.currentRoute.value.fullPath).toBe('/flow/automations/f9');
    expect(takeSaved('f9')?.written?.name).toBe('Typed meanwhile');
  });

  describe('left for another screen with its changes discarded', () => {
    const OTHER = { ...DRAFT, id: 'd2', name: 'Thank who came' } as DraftOut;

    /** Another screen opened over it and this one opened again at `back` from the list, as Ionic does it: the page
     *  stays mounted under the others, told that it left once the address has moved on, and told that it is on view
     *  again either after its address is `back` or, as Ionic also does, just before. */
    async function awayAndBack(m: Awaited<ReturnType<typeof setup>>, back: string, enterFirst = false) {
      await m.router.push('/tax/settings');
      await settle();
      pageLeft(m.wrapper);
      await m.router.push('/flow/automations');
      await settle();
      if (enterFirst) pageEnters(m.wrapper);
      await m.router.push(back);
      await settle();
      if (!enterFirst) pageEnters(m.wrapper);
      await settle();
    }
    const nameOf = (m: Awaited<ReturnType<typeof setup>>) => (m.find('flow-editor-name').element as HTMLElement & { value: string }).value;

    itReleasesOnLeave(async () => {
      const m = await setup('/flow/automations/new');
      await settle();
      return { ...m, change: () => ionValue(m.find('flow-editor-name').element, 'Discarded', 'ionInput'), shown: () => nameOf(m) };
    }, 'starts blank on coming back');

    itReleasesOnLeave(async () => {
      const call = { id: 's1', kind: 'http', method: 'GET', url: 'https://example.com/', headers: {}, body: '', timeout: 10 };
      const calling = { ...DRAFT, definition: { ...DRAFT.definition, steps: [call] } } as DraftOut;
      const m = await setup('/flow/automations/new?draft=d1');
      const openCall = async () => {
        await m.result('flow.draft.list', page([calling], 1, 100));
        await click(m.find('flow-step-open-s1').element);
        await m.reopen();
        await m.result('flow.secret.list', { rows: [], available: true });
      };
      await openCall();
      const secret = () => m.find('flow-http-secrets-s1-name').element as HTMLElement & { value?: string };
      const returned = async () => {
        await m.reopen();
        await openCall();
      };
      return { ...m, change: () => ionValue(secret(), 'STRIPE_KEY', 'ionInput'), shown: () => secret().value, returned };
    }, 'a secret half typed in a call of the assistant’s draft is not there on coming back');

    it('comes back with the assistant’s draft as it was drafted', async () => {
      const m = await setup('/flow/automations/new?draft=d1');
      await m.result('flow.draft.list', page([DRAFT, OTHER], 2, 100));
      await ionValue(m.find('flow-editor-name').element, 'Discarded', 'ionInput');
      await awayAndBack(m, '/flow/automations/new?draft=d1');
      expect(nameOf(m)).toBe('Call who did not come');
      expect(unsavedOn(m.wrapper.findComponent(AppPage).element)).toBe(false);
    });

    it('opened again at another draft, shows the one its address names', async () => {
      const m = await setup('/flow/automations/new?draft=d1');
      await m.result('flow.draft.list', page([DRAFT, OTHER], 2, 100));
      await awayAndBack(m, '/flow/automations/new?draft=d2&tab=test', true);
      expect(m.wrapper.findComponent(FlowEditor).props()).toMatchObject({ draft: OTHER, tab: 'test' });
      expect(nameOf(m)).toBe('Thank who came');
    });

    it('opened again at the same draft on another tab, shows that tab', async () => {
      const m = await setup('/flow/automations/new?draft=d1');
      await m.result('flow.draft.list', page([DRAFT, OTHER], 2, 100));
      await awayAndBack(m, '/flow/automations/new?draft=d1&tab=test', true);
      expect((m.find('flow-editor-tabs').element as HTMLElement & { value: string }).value).toBe('test');
    });

    it.each([false, true])('opened blank, comes back at a draft and shows it (told it is on view first: %s)', async (enterFirst) => {
      const m = await setup('/flow/automations/new');
      await settle();
      await awayAndBack(m, '/flow/automations/new?draft=d2', enterFirst);
      await m.live();
      expect(m.params('flow.draft.list')).toEqual([{ limit: 100 }]);
      await m.result('flow.draft.list', page([DRAFT, OTHER], 2, 100));
      expect(m.wrapper.findComponent(FlowEditor).props('draft')).toEqual(OTHER);
    });

    it('opened blank, back at a draft and left again, follows nothing under the other screen', async () => {
      const m = await setup('/flow/automations/new');
      await settle();
      await awayAndBack(m, '/flow/automations/new?draft=d2');
      await m.live();
      await m.result('flow.draft.list', page([DRAFT, OTHER], 2, 100));
      await m.router.push('/tax/settings');
      await settle();
      pageLeft(m.wrapper);
      await m.clock.advance(3000);
      expect(m.params('flow.draft.list')).toEqual([]);
    });

    it('on view, keeps what is typed when its address moves to a draft without leaving it', async () => {
      const m = await setup('/flow/automations/new');
      await settle();
      await awayAndBack(m, '/flow/automations/new');
      await ionValue(m.find('flow-editor-name').element, 'Typed', 'ionInput');
      await m.router.push('/flow/automations/new?draft=d1');
      await settle();
      expect(nameOf(m)).toBe('Typed');
      expect(m.params('flow.draft.list')).toEqual([]);
    });

    it('a draft saved from it, opened again without a draft, starts blank', async () => {
      const m = await setup('/flow/automations/new?draft=d1');
      await m.result('flow.draft.list', page([DRAFT], 1, 100));
      const editor = m.wrapper.findComponent(FlowEditor);
      editor.vm.$emit('saving', true);
      editor.vm.$emit('saved', { id: 'f9' } as FlowOut, () => null, '');
      await m.result('flow.draft.list', page([], 0, 100));
      await awayAndBack(m, '/flow/automations/new');
      expect(m.wrapper.findComponent(FlowEditor).props()).toMatchObject({ draft: null, initial: emptyDocument() });
    });
  });

  describe('a draft being saved', () => {
    /** The draft of the link open and «Save» pressed; each request waits for the test to answer it. */
    async function saving(on: boolean) {
      const m = await setup('/flow/automations/new?draft=d1');
      await m.result('flow.draft.list', page([DRAFT], 1, 100));
      const held: ((response: Response) => void)[] = [];
      m.net.onApi(() => new Promise<Response>((resolve) => void held.push(resolve)));
      if (on) await ionChecked(m.find('flow-editor-enabled').element, true);
      await click(m.find('flow-editor-save').element);
      const answer = async (status: number, body: unknown) => {
        held.shift()!(Response.json(body, { status }));
        await settle();
      };
      /** The drafts waiting come again without this one. */
      const usedUp = () => m.result('flow.draft.list', page([], 0, 100));
      const gone = () => m.wrapper.find('[data-testid=flow-draft-gone]').exists();
      const address = () => m.router.currentRoute.value.fullPath;
      return { ...m, answer, usedUp, gone, address };
    }
    const CREATED = { ...SAVED_FLOW, id: 'f9' };
    const REFUSED = { error: { code: 'not_allowed', message: 'You cannot turn it on.' } };

    it('turned on, opens its automation though the list without the draft comes between the two requests', async () => {
      const m = await saving(true);
      await m.answer(201, CREATED);
      await m.usedUp();
      expect(m.gone()).toBe(false);
      await m.answer(200, { ...CREATED, enabled: true });
      expect([m.gone(), m.address()]).toEqual([false, '/flow/automations/f9']);
      expect(takeSaved('f9')).toEqual({ written: null, failed: '', tested: false });
    });

    it('paused, opens its automation though the list without the draft comes before the answer', async () => {
      const m = await saving(false);
      await m.usedUp();
      expect(m.gone()).toBe(false);
      await m.answer(201, CREATED);
      expect([m.gone(), m.address()]).toEqual([false, '/flow/automations/f9']);
    });

    it('created but not turned on, opens its automation with the reason and the switch still to save', async () => {
      const m = await saving(true);
      await m.answer(201, CREATED);
      await m.usedUp();
      await m.answer(403, REFUSED);
      expect([m.gone(), m.address()]).toEqual([false, '/flow/automations/f9']);
      expect(takeSaved('f9')).toMatchObject({ written: { name: DRAFT.name, enabled: true }, failed: 'You cannot turn it on.' });
      expect(m.sent().filter((call) => call.path === '/api/flow/flows')).toHaveLength(1);
    });

    it('decided by someone else meanwhile, says it is no longer waiting', async () => {
      const m = await saving(true);
      await m.usedUp();
      await m.answer(409, { error: { code: 'conflict', message: 'That draft was already decided.' } });
      expect([m.gone(), m.address()]).toEqual([true, '/flow/automations/new?draft=d1']);
    });
  });
});
