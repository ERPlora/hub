// Types of apps/flow/schemas/runs.py for the SDK; what they follow, in ./fields.ts.
import type { Page } from '../../../../frontend/sdk-types';
import type { QuestionRole, RunStatus, TriggerKind } from './fields';
import type { Operator, Step, StepKind } from './document';
import type { FlowRefIn } from './flows';

export interface RunIn extends FlowRefIn {
  input?: Record<string, unknown>;
  /** The same on a retry, which answers with the run the first try started instead of running it again. */
  attempt_key?: string;
}

/** One entry of a run's log, as the engine writes it. */
export interface LogEntry {
  step: string;
  kind: StepKind;
  operation?: string;
  outcome:
    | 'done'
    | 'found'
    | 'not_found'
    | 'passed'
    | 'stopped'
    | 'waiting'
    | 'waited'
    | 'failed'
    | 'resumed'
    | 'skipped'
    | 'calling'
    | 'called'
    | 'asking'
    | 'answered'
    | 'expired'
    | 'thinking'
    | 'assistant_used'
    | 'assistant_answered'
    | 'assistant_proposed'
    | 'assistant_pinned_empty';
  /** Whether a read or an action the assistant used went well (`assistant_used`). */
  ok?: boolean;
  /** The data the step fixes that were empty, so the tool was not used (`assistant_pinned_empty`). */
  fields?: string[];
  /** What the assistant answered (`assistant_answered`). */
  text?: string;
  /** Who a question was asked of (`asking`). */
  role?: QuestionRole;
  /** The answer (`answered`) and its note. */
  approved?: boolean;
  note?: string;
  /** The host a call went to (`calling`, `called`). */
  host?: string;
  /** What a call answered (`called`). */
  status?: number;
  /** A failure of a step with «If it fails, carry on»: the run went on. */
  continued?: boolean;
  at: string;
  /** Who resumed it (`resumed`) or answered it (`answered`). */
  by?: string;
  count?: number;
  seconds?: number;
  until?: string;
  failed?: { path: string; op: Operator; value: unknown }[];
  error?: { code: string; message: string; fields?: Record<string, string>; technical?: string };
}

export interface RunOut {
  id: string;
  flow_id: string;
  flow_version: number;
  status: RunStatus;
  trigger_kind: TriggerKind;
  event_name: string;
  input: Record<string, unknown>;
  step_index: number;
  steps_total: number;
  /** Its steps as they were when it started: the ones its log names, even after the automation changes. */
  steps: Step[];
  log: LogEntry[];
  error_code: string;
  error_message: string;
  resume_at: string | null;
  started_at: string;
  finished_at: string | null;
  started_by: string;
  /** It stopped by an error at a step and can still be resumed there (`flow.run.retry`). */
  resumable: boolean;
}

export interface RunRefIn {
  id: string;
}

/** A run read by its id also says the words it is named by, in the caller's language: its automation and when it
 *  started, as the History says it (the assistant's card says them). */
export interface RunDetailOut extends RunOut {
  label: string;
}

export interface RunListIn {
  flow_id: string;
  status?: RunStatus;
  limit?: number;
  offset?: number;
}

export interface RunPageOut extends Page<RunOut> {
  failed: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'flow.flow.run': { input: RunIn; output: RunOut };
    'flow.run.list': { input: RunListIn; output: RunPageOut };
    'flow.run.get': { input: RunRefIn; output: RunDetailOut };
    'flow.run.retry': { input: RunRefIn; output: RunOut };
  }
}
