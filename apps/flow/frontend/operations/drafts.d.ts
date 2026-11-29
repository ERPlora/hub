// Types of apps/flow/schemas/drafts.py for the SDK; what they follow, in ./fields.d.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { Step, Trigger } from './document';

export interface DraftOut {
  id: string;
  name: string;
  definition: { trigger?: Trigger; steps?: Step[] };
  notes: string[];
  status: 'pending' | 'used' | 'dismissed';
  flow_id: string | null;
  created_at: string;
  created_by: string;
}

export interface DraftListIn {
  limit?: number;
  offset?: number;
}

export interface DraftRefIn {
  id: string;
}

export interface DraftProposeIn {
  name: string;
  definition: { trigger?: Trigger; steps: Step[] };
  notes?: string[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'flow.draft.list': { input: DraftListIn; output: Page<DraftOut> };
    'flow.draft.get': { input: DraftRefIn; output: DraftOut };
    'flow.draft.propose': { input: DraftProposeIn; output: DraftOut };
    'flow.draft.dismiss': { input: DraftRefIn; output: DraftOut };
  }
}
