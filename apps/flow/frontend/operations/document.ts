// Types of apps/flow/schemas/triggers.py and steps.py for the SDK: an automation's document, when it starts and
// what it does, with the comparisons both make; what they follow, in ./fields.ts.
import type { Weekday } from '../../../../frontend/sdk-types';
import type { QuestionRole } from './fields';

export type Operator = 'eq' | 'neq' | 'in' | 'exists' | 'contains' | 'gt' | 'gte' | 'lt' | 'lte';
/** `{path: {operator: value}}`, every comparison at once. */
export type Condition = Record<string, Partial<Record<Operator, unknown>>>;

export interface EventTrigger {
  kind: 'event';
  event: string;
  filter?: Condition;
}
export interface ScheduleTrigger {
  kind: 'schedule';
  every: 'day' | 'week' | 'month';
  time: string;
  weekday?: Weekday | null;
  day?: number | null;
}
export interface AtTrigger {
  kind: 'at';
  at: string;
}
export interface ManualTrigger {
  kind: 'manual';
}
export type Trigger = EventTrigger | ScheduleTrigger | AtTrigger | ManualTrigger;

/** «Only if…» and «If it fails, carry on» (FLOW-F25): absent, the step always runs and a failure stops the run. */
export interface StepOptions {
  run_if?: Condition;
  on_error?: 'stop' | 'continue';
}
export interface CommandStep extends StepOptions {
  id: string;
  kind: 'command';
  operation: string;
  params: Record<string, unknown>;
}
export interface QueryStep extends StepOptions {
  id: string;
  kind: 'query';
  operation: string;
  params: Record<string, unknown>;
  result: 'first' | 'count';
}
export interface ConditionStep {
  id: string;
  kind: 'condition';
  when: Condition;
}
export interface DelayStep {
  id: string;
  kind: 'delay';
  seconds: number;
  run_if?: Condition;
}
/** «Call another system» (FLOW-F27): its texts may read `{{secret.NAME}}` and `{{run.idempotency_key}}`. */
export interface HttpStep extends StepOptions {
  id: string;
  kind: 'http';
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  url: string;
  headers: Record<string, string>;
  body: string;
  timeout: number;
}
/** «Ask someone first» (FLOW-F28): the run waits for a person's yes or no. */
export interface AskStep {
  id: string;
  kind: 'ask';
  /** The question; `{{…}}` data are filled in when it is asked. */
  title: string;
  details: string;
  /** Who answers: '' whoever runs the business, `manager` or `employee`. */
  role: QuestionRole;
  /** How long to wait: 1 to 720 hours. */
  hours: number;
  on_no: 'stop' | 'continue';
  on_timeout: 'no' | 'stop' | 'continue';
  run_if?: Condition;
}
/** «Ask the assistant» (FLOW-F37): it does the task with nobody in front, with what the step names and was granted. */
export interface AssistantStep extends StepOptions {
  id: string;
  kind: 'assistant';
  /** What it is asked; `{{…}}` data are filled in when it runs. */
  prompt: string;
  /** The reads and actions it may use, by name: each one a permission of the automation. */
  tools: string[];
  /** Data a tool always gets, `{tool: {input: value}}`, filled in when it runs: the assistant never sees them nor
   *  changes them. Absent: none. */
  pinned?: Record<string, Record<string, unknown>>;
  /** With `ask`: what tells whoever asked for a change that it waits for a yes, brought by an app's own automation. */
  waiting?: { operation: string; params: Record<string, unknown>; said: string; unanswered?: { operation: string; params: Record<string, unknown> } };
  /** More data it hands over beside its answer, `{name: what to write in it}`, brought by an app's own automation. */
  also?: Record<string, string>;
  /** `ask`: a change waits for a yes in «Waiting for your answer»; `auto`: it makes it on its own. */
  mode: 'ask' | 'auto';
  /** Most turns: 1 to 10. */
  max_rounds: number;
}
export type Step = CommandStep | QueryStep | ConditionStep | DelayStep | HttpStep | AskStep | AssistantStep;
export type StepKind = Step['kind'];
