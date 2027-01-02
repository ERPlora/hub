import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';

import { mountFlow } from '../__tests__/mount-flow';
import { SAVED_FLOW as FLOW } from '../__tests__/saved-flow';
import { fromFlow } from '../lib/document';
import type { DraftOut } from '../../../../frontend/generated/operation-types/flow';
import { type FlowSave, useFlowSave } from './useFlowSave';

const ON = { ...fromFlow(FLOW), enabled: true };
const REFUSED = [403, { error: { code: 'not_allowed', message: 'You cannot turn it on.' } }] as [number, unknown];

async function setup(answers: Record<string, [number, unknown]>) {
  let save!: FlowSave;
  const Host = defineComponent({
    setup() {
      save = useFlowSave();
      return () => h('div');
    },
  });
  const m = await mountFlow(Host, { answers });
  const calls = () => m.sent().map((call) => [call.path, call.body]);
  return { save, calls };
}

describe('useFlowSave', () => {
  it('creates a new one with its draft, and turns it on in a request of its own', async () => {
    const on = { ...FLOW, enabled: true };
    const { save, calls } = await setup({ '/api/flow/flows': [201, FLOW], '/api/flow/flows/set_enabled': [200, on] });
    expect(await save.send(ON, null, { id: 'd1' } as DraftOut)).toEqual({ flow: on, failure: null });
    expect(calls()).toEqual([
      ['/api/flow/flows', expect.objectContaining({ name: 'Big sale', draft_id: 'd1' })],
      ['/api/flow/flows/set_enabled', { id: 'f1', enabled: true }],
    ]);
  });

  it('gives back the one it created with the reason it is not on', async () => {
    const { save } = await setup({ '/api/flow/flows': [201, FLOW], '/api/flow/flows/set_enabled': REFUSED });
    const { flow, failure } = await save.send(ON, null, null);
    expect(flow).toEqual(FLOW);
    expect((failure as ApiError).code).toBe('not_allowed');
  });

  it('rejects when nothing was created, and when a saved one could not be turned on', async () => {
    const refused = await setup({ '/api/flow/flows': REFUSED });
    await expect(refused.save.send(ON, null, null)).rejects.toMatchObject({ code: 'not_allowed' });
    const saved = await setup({ '/api/flow/flows/update': [200, FLOW], '/api/flow/flows/set_enabled': REFUSED });
    await expect(saved.save.send(ON, FLOW, null)).rejects.toMatchObject({ code: 'not_allowed' });
    expect(saved.save.saving.value).toBe(false);
  });
});
