// Types of apps/tip/schemas/split.py for the SDK: the cash tips declared at a working day, the rules of the split and
// the preview of a day. Money in cents; points and percentages travel as decimal text («0.50»).

export interface DeclarationIn {
  amount: number;
}

export interface DeclarationOut {
  id: string;
  member_id: string;
  member_name: string;
  shift_id: string;
  day: string;
  amount: number;
  created_at: string;
  updated_at: string;
}

export type SplitBy = 'hours' | 'equal';
export type TipOutBase = 'sales' | 'tips';

export interface PoolRoleIn {
  role_id?: string | null;
  role?: string | null;
  points?: string;
}

export interface TipOutIn {
  from_role_id?: string | null;
  from_role?: string | null;
  to_role_id?: string | null;
  to_role?: string | null;
  percent: string;
  base?: TipOutBase;
}

export interface RuleIn {
  name: string;
  split_by?: SplitBy;
  roles?: PoolRoleIn[];
  tip_outs?: TipOutIn[];
}

/** A rule, by its id or by its name; the id wins. */
export interface RuleRefIn {
  id?: string | null;
  rule?: string | null;
}

/** Only what is sent changes; roles or tip-outs sent replace the rule's whole list. */
export interface RulePatchIn extends RuleRefIn {
  name?: string | null;
  split_by?: SplitBy | null;
  roles?: PoolRoleIn[] | null;
  tip_outs?: TipOutIn[] | null;
}

export interface PoolRoleOut {
  role_id: string;
  role_name: string;
  points: string;
}

export interface TipOutOut {
  from_role_id: string;
  from_role_name: string;
  to_role_id: string;
  to_role_name: string;
  percent: string;
  base: TipOutBase;
}

export interface RuleOut {
  id: string;
  name: string;
  split_by: SplitBy;
  roles: PoolRoleOut[];
  tip_outs: TipOutOut[];
  created_at: string;
  updated_at: string;
}

export interface PolicyOut {
  rules: RuleOut[];
}

export interface PreviewIn {
  /** The business day, ISO; empty: today. */
  day?: string | null;
}

export interface PreviewLineOut {
  member_id: string;
  member_name: string;
  /** Empty: no role in Staff. */
  role_name: string;
  /** `null`: no working day that day (and always without rules). */
  worked_seconds: number | null;
  tips: number;
  declared: number;
  gives: number;
  receives: number;
  total: number;
}

export interface PreviewOut {
  day: string;
  has_rules: boolean;
  /** A working day of that day is open or waiting for review: it cannot be approved yet. */
  open_shifts: boolean;
  rows: PreviewLineOut[];
  tips: number;
  declared: number;
  unassigned: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tip.declaration.add': { input: DeclarationIn; output: DeclarationOut };
    'tip.policy.get': { input: Record<string, never>; output: PolicyOut };
    'tip.policy.preview': { input: PreviewIn; output: PreviewOut };
    'tip.rule.create': { input: RuleIn; output: RuleOut };
    'tip.rule.update': { input: RulePatchIn; output: RuleOut };
    'tip.rule.delete': { input: RuleRefIn; output: RuleOut };
  }
}
