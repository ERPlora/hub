// The requests of «Save» in the editor: the document, then the switch when it changed. A new automation goes as an
// attempt whose lost answer is said as such, and saving again does not make it twice.
import { useCommand } from '@erplora/ui/sdk';
import { computed, type ComputedRef } from 'vue';

import { type FlowDocument, toPayload } from '../lib/document';
import type { DraftOut } from '../operations/drafts';
import type { FlowOut } from '../operations/flows';
import { useAttempted } from '../../../../base/frontend/lib/attempted';
import { usePhrasing } from './usePhrasing';

export interface FlowSave {
  saving: ComputedRef<boolean>;
  /** Saves `sent` over `current`, or creates it (`null`) using up its draft. One that was created but could not be
   *  turned on comes back with the `failure`: it exists, so sending it again would make another. */
  send: (sent: FlowDocument, current: FlowOut | null, draft: DraftOut | null) => Promise<{ flow: FlowOut; failure: unknown }>;
}

export function useFlowSave(): FlowSave {
  const phrasing = usePhrasing();
  const create = useAttempted('flow.flow.create', 'flow', () => phrasing.value.t('flow.editor.createUnknown'));
  const update = useCommand('flow.flow.update');
  const switching = useCommand('flow.flow.set_enabled');

  const send: FlowSave['send'] = async (sent, current, draft) => {
    const payload = toPayload(sent);
    const flow = current
      ? await update.run({ id: current.id, ...payload })
      : await create.run({ ...payload, ...(draft ? { draft_id: draft.id } : {}) });
    if (flow.enabled === sent.enabled) return { flow, failure: null };
    try {
      // The switch goes on its own: turning on is `flow.flow.set_enabled`'s, which the assistant confirms.
      return { flow: await switching.run({ id: flow.id, enabled: sent.enabled }), failure: null };
    } catch (failure) {
      if (current) throw failure;
      return { flow, failure };
    }
  };

  return { saving: computed(() => create.pending.value || update.pending.value || switching.pending.value), send };
}
