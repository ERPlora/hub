// Types of apps/flow/schemas/flows.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { DeletedOut, RunStatus, TriggerKind } from './fields';
import type { Step, Trigger } from './document';

export interface FlowRefIn {
  id?: string;
  flow?: string;
}

export interface FlowListIn {
  search?: string;
  enabled?: boolean;
  trigger_kind?: TriggerKind;
  sort?: '-updated_at' | 'updated_at' | 'name' | '-name';
  limit?: number;
  offset?: number;
}

export interface LastRunOut {
  id: string;
  status: RunStatus;
  started_at: string;
}

/** What its app fixes today on an automation built from one of its recipes, never taken off from it (FLOW-F36): the
 *  data its «Only when…» has a condition on while it starts on `event`, and, by step id and tool, the fixed data of its
 *  «Ask the assistant» steps. Another value of the owner's goes; an update that leaves one out is `flow.recipe_fixed`. */
export interface FixedByAppOut {
  app: string;
  app_name: string;
  event: string;
  filter: string[];
  pinned: Record<string, Record<string, string[]>>;
}

export type FlowState = 'active' | 'paused' | 'unfinished';

export interface FlowOut {
  id: string;
  name: string;
  enabled: boolean;
  /** As the document writes it; a schedule carries `weekday` and `day` (null when they do not apply). */
  trigger: Trigger;
  /** When it starts, in the reader's words, as its row says it under its name. */
  trigger_label: string;
  steps: Step[];
  grants: string[];
  required_grants: string[];
  missing_grants: string[];
  /** As its row says it: paused when off, unfinished when on without every permission it asks for. */
  state: FlowState;
  version: number;
  next_fire_at: string | null;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
  last_run: LastRunOut | null;
  fixed_by_app?: FixedByAppOut | null;
  /** The id of the gallery card it was created with; empty for the rest. */
  gallery_card: string;
}

export interface CreateIn {
  name?: string;
  trigger?: Trigger;
  steps?: Step[];
  draft_id?: string | null;
  gallery_card?: string;
  /** The same on a retry, which answers with the automation the first try made. */
  attempt_key?: string;
}

/** `attempt_key`: the same on a retry, which answers with the copy the first try made. */
export interface DuplicateIn extends FlowRefIn {
  attempt_key?: string;
}

export interface UpdateIn extends FlowRefIn {
  name?: string;
  trigger?: Trigger;
  steps?: Step[];
}

export interface EnabledIn extends FlowRefIn {
  enabled: boolean;
}

export interface GrantIn extends FlowRefIn {
  operations: string[];
}

export interface StatusIn {
  event: string;
  operation: string;
}

export interface StatusOut {
  total: number;
  enabled: number;
  unfinished: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'flow.flow.list': { input: FlowListIn; output: Page<FlowOut> };
    'flow.flow.detail': { input: FlowRefIn; output: FlowOut };
    'flow.flow.status': { input: StatusIn; output: StatusOut };
    'flow.flow.create': { input: CreateIn; output: FlowOut };
    'flow.flow.update': { input: UpdateIn; output: FlowOut };
    'flow.flow.set_enabled': { input: EnabledIn; output: FlowOut };
    'flow.flow.duplicate': { input: DuplicateIn; output: FlowOut };
    'flow.flow.delete': { input: FlowRefIn; output: DeletedOut };
    'flow.flow.grant': { input: GrantIn; output: FlowOut };
  }
}
