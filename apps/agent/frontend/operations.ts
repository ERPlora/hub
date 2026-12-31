// Types of the agent's operations for the SDK (`useLive`, `useCommand`), from apps/agent/schemas.py. Written by hand:
// keep them in step with it and with `frontend/generated/operations.json`.

export interface AssignmentRefIn {
  app: string;
}

export interface Assignment {
  app: string;
  name: string;
  icon: string;
  /** What the agent does in this app, in one sentence. */
  work: string;
  /** Whether the business has the app turned on: only then is the agent assigned to it. */
  active: boolean;
  assigned: boolean;
}

export interface Prohibition {
  title: string;
  reason: string;
}

export interface ProhibitionGroup {
  key: string;
  title: string;
  entries: Prohibition[];
}

export interface AgentPlan {
  included: boolean;
  /** None when the business has no plan and its figure is erplora.com's. */
  replies_per_month: number | null;
  missing: 'plan' | 'demo' | null;
}

export interface AgentUsage {
  used: number;
  limit: number;
  resets_at: string | null;
  /** Whether another reply does not fit, thinking as much as the agent does now. */
  spent: boolean;
}

/** A deep reply counts as two of the month's. */
export type AgentLevel = 'normal' | 'deep';

export interface AgentSettings {
  level: AgentLevel;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'agent.assignment.list': { input: Record<string, never>; output: { rows: Assignment[] } };
    'agent.assignment.assign': { input: AssignmentRefIn; output: Assignment };
    'agent.assignment.unassign': { input: AssignmentRefIn; output: Assignment };
    'agent.prohibition.list': { input: Record<string, never>; output: { groups: ProhibitionGroup[] } };
    'agent.plan.get': { input: Record<string, never>; output: AgentPlan };
    'agent.usage.get': { input: Record<string, never>; output: AgentUsage };
    'agent.settings.get': { input: Record<string, never>; output: AgentSettings };
    'agent.settings.update': { input: AgentSettings; output: AgentSettings };
  }
}
