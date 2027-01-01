// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface AgentPlanOut {
  /** Whether this business has the agent. */
  included: boolean;
  /** The agent's replies a month the plan includes; none when the business has no plan and its figure is erplora.com's. */
  replies_per_month: number | null;
  /** Why there is no agent: the plan does not include it, or the business is a demo. */
  missing: 'plan' | 'demo' | null;
}

export interface AgentUsageOut {
  /** The agent's replies used this month, as erplora.com counts them; a deep one counts two. */
  used: number;
  /** The agent's replies the business has a month. */
  limit: number;
  /** When they come back. */
  resets_at: string | null;
  /** Whether another reply does not fit, thinking as much as the agent does now. */
  spent: boolean;
}

export interface AssignmentListOut {
  rows: AssignmentOut[];
}

export interface AssignmentOut {
  /** The app's id. */
  app: string;
  /** The app's name, in the reader's language. */
  name: string;
  icon: string;
  /** What the agent does in this app, in one sentence. */
  work: string;
  /** Whether the business has the app turned on: only then is the agent assigned to it. */
  active: boolean;
  /** Whether the agent is assigned to the app. */
  assigned: boolean;
}

export interface AssignmentRefIn {
  /** The app, by its id: «whatsapp_inbox». */
  app: string;
}

export type Level = 'normal' | 'deep';

export interface ProhibitionGroupOut {
  key: string;
  title: string;
  entries: ProhibitionOut[];
}

export interface ProhibitionListOut {
  groups: ProhibitionGroupOut[];
}

export interface ProhibitionOut {
  title: string;
  /** Why the agent never does it. */
  reason: string;
}

export interface SettingsOut {
  /** normal, or deep: each reply counts as two of the month's. */
  level: Level;
}

export interface SettingsUpdateIn {
  /** normal, or deep: it thinks each reply more, and each one counts as two of the month's. */
  level: Level;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'agent.assignment.assign': { input: AssignmentRefIn; output: AssignmentOut };
    /** No input: the apps of the business of the request. */
    'agent.assignment.list': { input: Record<string, never>; output: AssignmentListOut };
    'agent.assignment.unassign': { input: AssignmentRefIn; output: AssignmentOut };
    /** No input: the plan of the business of the request. */
    'agent.plan.get': { input: Record<string, never>; output: AgentPlanOut };
    /** No input: the list is the platform's, the same for every business. */
    'agent.prohibition.list': { input: Record<string, never>; output: ProhibitionListOut };
    /** No input: the agent of the business of the request. */
    'agent.settings.get': { input: Record<string, never>; output: SettingsOut };
    'agent.settings.update': { input: SettingsUpdateIn; output: SettingsOut };
    /** The agent's replies of this month: used, of how many, and when they come back. What cannot be read is an error, never a number made up. */
    'agent.usage.get': { input: Record<string, never>; output: AgentUsageOut };
  }
}
