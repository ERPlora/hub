// Types of apps/flow/schemas/dry_run.py for the SDK; what they follow, in ./fields.ts.
import type { AssistantField } from '@erplora/ui/components';
import type { DatumKind } from './catalog';
import type { Operator, StepKind } from './document';

export interface SampleIn {
  event: string;
}

export interface SampleOut {
  found: boolean;
  event: string;
  at: string | null;
  payload: Record<string, unknown>;
  /** The amounts it brought, by path (`input.total`), in its currency as a person reads them («1,50 €»). */
  amounts: Record<string, string>;
  /** What each datum it brought is, by path. */
  kinds?: Record<string, DatumKind>;
}

export interface TestIn {
  id?: string;
  /** `{trigger, steps}` as JSON text. */
  document: string;
}

export interface ClauseOut {
  path: string;
  op: Operator;
  value: unknown;
}

export type TestOutcome =
  | 'skipped'
  | 'would_call'
  | 'would_ask'
  | 'would_ask_assistant'
  | 'high_risk'
  | 'would_run'
  | 'stops_here'
  | 'cannot_tell'
  | 'waits'
  | 'refused'
  | 'not_allowed'
  | 'unavailable'
  | 'not_reached';

/** A datum an «Ask the assistant» step fixes, as «Try it» would fill it in. */
export interface PinnedOut {
  tool: string;
  field: string;
  /** What it would be, as the card of the change says it (a record by its name); `null` when empty, unknown or a
   *  record the person trying it may not read (the card leaves it out). */
  said: AssistantField | null;
  /** `empty`: its tool would not be used; `unknown`: it reads a step that does not run here. */
  state: 'filled' | 'empty' | 'unknown';
}

export interface TestStepOut {
  id: string;
  kind: StepKind;
  outcome: TestOutcome;
  operation: string;
  params: Record<string, unknown>;
  empty: string[];
  /** The fields of the step that read a step that does not run here (`title`; `body` of a call), never a path. */
  unknown: string[];
  errors: Record<string, string>;
  failed: ClauseOut[];
  seconds: number | null;
  /** The data an «Ask the assistant» step fixes, tool by tool; absent or empty for any other step. */
  pinned?: PinnedOut[];
}

export interface TestOut {
  sample: SampleOut;
  starts: boolean;
  trigger_failed: ClauseOut[];
  steps: TestStepOut[];
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'flow.flow.test': { input: TestIn; output: TestOut };
    'flow.event.sample': { input: SampleIn; output: SampleOut };
  }
}
