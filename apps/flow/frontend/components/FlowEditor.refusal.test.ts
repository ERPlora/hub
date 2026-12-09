// A refused save of the editor: the reason under a step's field goes as soon as that field is typed again, before
// «Save» (FLOW-F19, the address of «Call another system»; hub#3322).
import { describe, expect, it } from 'vitest';

import type { FlowOut } from '../operations/flows';
import { click, mountFlow, settle } from '../__tests__/mount-flow';
import { fromFlow } from '../lib/document';
import FlowEditor from './FlowEditor.vue';

const REASON = 'Write the address by hand, starting with https:// and the name of its server, with no user or password.';

const CALL_FLOW: FlowOut = {
  id: 'f2',
  name: 'Ping',
  enabled: false,
  trigger: { kind: 'manual' },
  steps: [{ id: 's1', kind: 'http', method: 'GET', url: 'http://pre.erplora.com/readyz', headers: {}, body: '', timeout: 10 }],
  grants: [],
  required_grants: [],
  missing_grants: [],
  state: 'paused',
  version: 1,
  next_fire_at: null,
  created_at: '2026-12-09T10:00:00+01:00',
  updated_at: '2026-12-09T10:00:00+01:00',
  created_by: '',
  updated_by: '',
  gallery_card: '',
  last_run: null,
};

describe('FlowEditor: a refused save', () => {
  it('takes the reason under a call’s address away as soon as the address is typed again', async () => {
    const refusal = { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { 'steps.0.http.url': REASON } };
    const m = await mountFlow(FlowEditor, {
      props: { tab: 'steps', draft: null, flow: CALL_FLOW, initial: fromFlow(CALL_FLOW) },
      answers: { '/api/flow/catalog': [200, { off_apps: [], events: [], actions: [] }], '/api/flow/flows/update': [422, { error: refusal }] },
    });
    await settle();
    await click(m.find('flow-editor-save').element);
    await settle();
    const reason = () => m.wrapper.find('.flow-value__error');
    expect(reason().text()).toBe(REASON);

    reason().element.parentElement?.querySelector('input')?.dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(reason().exists()).toBe(false);
  });
});
