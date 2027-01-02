// What the page of a new automation shows for the address it was opened at: the blank editor, or the assistant's draft
// it names, followed among the ones waiting only while it is on the screen.
import { describe, expect, it } from 'vitest';

import { mountFlow, page, settle } from '../__tests__/mount-flow';
import { emptyDocument } from '../lib/document';
import type { DraftOut } from '../../../../frontend/generated/operation-types/flow';
import FlowEditor from './FlowEditor.vue';
import NewFlowBody from './NewFlowBody.vue';

const DRAFT = {
  id: 'd1',
  name: 'Call who did not come',
  definition: { trigger: { kind: 'manual' }, steps: [] },
  notes: [],
  status: 'pending',
} as unknown as DraftOut;

const mountBody = (draftId: string, tab = 'steps') =>
  mountFlow(NewFlowBody, { props: { draftId, tab }, answers: { '/api/flow/catalog': [200, { events: [], actions: [] }] } });

describe('NewFlowBody', () => {
  it('without a draft, the blank editor and no drafts followed', async () => {
    const m = await mountBody('');
    await settle();
    expect(m.wrapper.findComponent(FlowEditor).props()).toMatchObject({ draft: null, initial: emptyDocument(), tab: 'steps' });
    expect(m.params('flow.draft.list')).toEqual([]);
  });

  it('with a draft, the editor on it at the tab it is given', async () => {
    const m = await mountBody('d1', 'test');
    await m.live();
    await m.result('flow.draft.list', page([DRAFT], 1, 100));
    expect(m.wrapper.findComponent(FlowEditor).props()).toMatchObject({ draft: DRAFT, tab: 'test' });
  });

  it('gone from the screen, follows the drafts no more', async () => {
    const m = await mountBody('d1');
    await m.live();
    await m.result('flow.draft.list', page([DRAFT], 1, 100));
    m.wrapper.unmount();
    await m.clock.advance(3000);
    expect(m.params('flow.draft.list')).toEqual([]);
  });
});
