// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface SalePage_TipOut_ {
  /** The rows of this page. */
  rows: TipOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface DeclarationIn {
  /** The cash tips received in hand during today's working day, in cents. */
  amount: number;
}

export interface DeclarationOut {
  id: string;
  /** Whose they are: the caller's record of the team. */
  member_id: string;
  /** Their name. */
  member_name: string;
  /** The working day of Time clock they were received in. */
  shift_id: string;
  /** That working day's business day. */
  day: string;
  /** In cents: the last declared. */
  amount: number;
  created_at: string;
  updated_at: string;
}

export interface FiguresOut {
  /** By card, in cents. */
  card: number;
  /** In cash, in cents. */
  cash: number;
  /** Any other way (transfer, Bizum…), in cents. */
  other: number;
  /** All of them, in cents. */
  total: number;
  /** How many tips. */
  count: number;
}

export interface MethodSuggestionsIn {
  method_id: string;
  /** Its three suggestions, in the order they show. */
  suggestions: SuggestionGiven[];
}

export interface MethodSuggestionsOut {
  /** Sales' payment method. */
  method_id: string;
  /** Its name in the reader's language. */
  method_name: string;
  /** cash, card, transfer or other. */
  method_type: 'cash' | 'card' | 'transfer' | 'other';
  /** Its three suggestions. */
  suggestions: Suggestion[];
}

export interface MineOut {
  /** Whose they are: the caller's record of the team. */
  member_name: string;
  /** Today's business day. */
  today: string;
  /** The Monday the week starts on. */
  week_from: string;
  /** Today's. */
  day: FiguresOut;
  /** From week_from to today. */
  week: FiguresOut;
  /** Their voided tips among today's: not in day. */
  day_voided: FiguresOut;
  /** Their voided tips among the week's: not in week. */
  week_voided: FiguresOut;
  /** What was already paid to them in tips, in cents. */
  paid: number;
  /** What is still to pay them, in cents; negative: they declared more than was left to them. */
  pending: number;
}

export interface PayoutIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** Who is paid. */
  member_id: string;
  /** How much, in cents; empty: all that is pending. */
  amount?: number | null;
  /** cash: out of the open drawer; other: a bank transfer, the payroll… */
  way?: 'cash' | 'other';
}

export interface PayoutOut {
  id: string;
  member_id: string;
  member_name: string;
  /** Paid, in cents. */
  amount: number;
  way: 'cash' | 'other';
  /** The cash session it left; empty: paid another way. */
  session_id: string | null;
  /** What is still pending for that person after it, in cents. */
  pending: number;
  created_at: string;
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
}

export interface PendingIn {
  /** Only this person. */
  member_id?: string | null;
}

export interface PendingOut {
  /** A line per person with something approved or paid, by name. */
  rows: PendingRowOut[];
  /** What is still to pay to those people, in cents. */
  pending: number;
}

export interface PendingRowOut {
  member_id: string;
  member_name: string;
  /** Approved for them, less the cash they declared, in cents. */
  owed: number;
  /** Already paid to them, in cents. */
  paid: number;
  /** Still to pay, in cents; negative: they declared more than was left to them. */
  pending: number;
}

export interface PolicyOut {
  /** Every rule of the split, by name; none: each tip is whoever served's. */
  rules: RuleOut[];
}

export interface PoolDayIn {
  /** The business day, from 00:00 to 24:00 in the business's time. */
  day: string;
}

export interface PoolOut {
  /** The approved day's id; empty: not approved. */
  id: string | null;
  day: string;
  /** Approved: each one's share is fixed. */
  settled: boolean;
  /** When it was approved. */
  settled_at: string | null;
  /** Who approved it, by the name a colleague reads. */
  settled_by: string;
  /** No person did it (settled_by): the platform (the system, an automation, a recovery). */
  settled_by_platform: boolean;
  /** true: tips of that day are paid out already, so it cannot be reopened (someone of it was paid since it was approved) or approved (it is up to the last payout made without split rules). */
  paid: boolean;
  /** Each person's fixed share, by name; none when not approved. */
  rows: PoolShareOut[];
  /** All the day's active tips when approved, in cents. */
  tips: number;
  /** All the cash declared that day, in cents. */
  declared: number;
  /** The pool's tips no rule took, in cents. */
  unassigned: number;
}

export interface PoolRoleIn {
  role_id?: string | null;
  /** The role's name, when its id is not known. */
  role?: string | null;
  /** Its points; 0 puts its people's tips in and gives them nothing. */
  points?: number | string;
}

export interface PoolRoleOut {
  role_id: string;
  role_name: string;
  points: string;
}

export interface PoolShareOut {
  member_id: string;
  member_name: string;
  /** Their role in Staff now; empty: none. */
  role_name: string;
  /** Seconds clocked that day; empty: no working day that day. */
  worked_seconds: number | null;
  /** Their own tips of the day, in cents. */
  tips: number;
  /** The cash tips they declared that day, in cents. */
  declared: number;
  /** What they give (tip-outs and into the pool), in cents. */
  gives: number;
  /** What they receive (tip-outs and from the pool), in cents. */
  receives: number;
  /** What is left to them after the split, in cents. */
  total: number;
}

export interface PreviewIn {
  /** The business day to split; empty: today. */
  day?: string | null;
}

export interface PreviewLineOut {
  member_id: string;
  member_name: string;
  /** Their role in Staff; empty: none. */
  role_name: string;
  /** Seconds clocked that day; empty: no working day that day. */
  worked_seconds: number | null;
  /** Their own tips of the day, in cents. */
  tips: number;
  /** The cash tips they declared that day, in cents. */
  declared: number;
  /** What they give (tip-outs and into the pool), in cents. */
  gives: number;
  /** What they receive (tip-outs and from the pool), in cents. */
  receives: number;
  /** What is theirs after the split, in cents. */
  total: number;
}

export interface PreviewOut {
  day: string;
  /** false: no rule, each tip is whoever served's. */
  has_rules: boolean;
  /** true: a working day of that day is open or waiting for review in Time clock, so it cannot be approved yet; only read with rules. */
  open_shifts: boolean;
  /** A line per person with tips, a declaration or a working day, by name. */
  rows: PreviewLineOut[];
  /** All the day's active tips, in cents. */
  tips: number;
  /** All the day's declared cash tips, in cents. */
  declared: number;
  /** The pool's tips of no person no rule takes, in cents. */
  unassigned: number;
}

export interface ReportIn {
  /** person: a line per person; shift: a line per working day clocked in Time clock. */
  by?: 'person' | 'shift';
  /** From this business day on; empty: date_to. */
  date_from?: string | null;
  /** Up to this business day; empty: today. */
  date_to?: string | null;
}

export interface ReportOut {
  /** person or shift. */
  by: 'person' | 'shift';
  /** Its first business day. */
  date_from: string;
  /** Its last business day. */
  date_to: string;
  /** By shift, false when Time clock's working days cannot be read (the app off): no lines. */
  shifts_available: boolean;
  /** By person, the unassigned last; by shift, the outside ones last. */
  rows: ReportRowOut[];
  /** The period's active tips. */
  totals: FiguresOut;
  /** The voided tips among those recorded in the period, the pool's too: in no line nor in totals. */
  voided: FiguresOut;
}

export interface ReportRowOut {
  /** By card, in cents. */
  card: number;
  /** In cash, in cents. */
  cash: number;
  /** Any other way (transfer, Bizum…), in cents. */
  other: number;
  /** All of them, in cents. */
  total: number;
  /** How many tips. */
  count: number;
  /** Whose; empty: unassigned or to the pool, or outside a working day. */
  member_id: string | null;
  /** Their name. */
  member_name: string;
  /** By shift, the working day; empty: outside a clocked working day. */
  shift_id: string | null;
  /** When that working day was clocked in. */
  clock_in_at: string | null;
  /** When it was clocked out; empty: still open. */
  clock_out_at: string | null;
}

export interface RuleIn {
  /** Its name, unique in the business (e.g. «Floor pool»). */
  name: string;
  /** hours: each person's points times their clocked hours that day; equal: their points alone. */
  split_by?: 'hours' | 'equal';
  /** The roles of its pool: all the day's tips of their people go in and are shared among them. */
  roles?: PoolRoleIn[];
  /** What a role hands over to another one before the pool. */
  tip_outs?: TipOutIn[];
}

export interface RuleOut {
  id: string;
  name: string;
  split_by: 'hours' | 'equal';
  /** The roles of its pool, by name. */
  roles: PoolRoleOut[];
  /** Its tip-outs, by the names of their roles. */
  tip_outs: TipOutOut[];
  created_at: string;
  updated_at: string;
}

/** Only what is sent changes; roles or tip-outs sent replace the rule's whole list. */
export interface RulePatchIn {
  id?: string | null;
  /** Its name, when its id is not known. */
  rule?: string | null;
  /** Its new name. */
  name?: string | null;
  /** hours: each person's points times their clocked hours that day; equal: their points alone. */
  split_by?: 'hours' | 'equal' | null;
  /** The roles of its pool, all of them. */
  roles?: PoolRoleIn[] | null;
  /** Its tip-outs, all of them. */
  tip_outs?: TipOutIn[] | null;
}

/** A rule, by its id or by its name; the id wins. */
export interface RuleRefIn {
  id?: string | null;
  /** Its name, when its id is not known. */
  rule?: string | null;
}

export interface SettingsOut {
  /** A tip is asked for at the charge. */
  enabled: boolean;
  /** Another amount is allowed besides the suggestions. */
  allow_custom: boolean;
  /** Which suggestion comes chosen, 1 to 3; 0: «No tip». */
  preselected: 0 | 1 | 2 | 3;
  /** Every active payment method of Sales, with its suggestions. */
  methods: MethodSuggestionsOut[];
}

/** Only what is sent changes; ``null`` leaves a setting as it is. */
export interface SettingsPatchIn {
  /** Ask for a tip at the charge. */
  enabled?: boolean | null;
  /** Allow another amount besides the suggestions. */
  allow_custom?: boolean | null;
  /** Which suggestion comes chosen, 1 to 3; 0: «No tip». */
  preselected?: 0 | 1 | 2 | 3 | null;
  /** The suggestions of each payment method sent; the others keep theirs. */
  methods?: MethodSuggestionsIn[] | null;
}

export interface SuggestedTipOut {
  /** The percentage it is; empty when it is a fixed amount. */
  percent: number | null;
  /** The tip it comes to, in cents. */
  amount: number;
}

/** A percentage of the check's total before discounts, or an amount: one of the two. */
export interface Suggestion {
  /** A percentage, 1 to 100. */
  percent: number | null;
  /** An amount, in cents. */
  amount: number | null;
}

/** A percentage of the check's total before discounts, or an amount: one of the two. */
export interface SuggestionGiven {
  /** A percentage, 1 to 100. */
  percent?: number | null;
  /** An amount, in cents. */
  amount?: number | null;
}

export interface SuggestionIn {
  /** The payment method chosen. */
  method_id: string;
  /** The check's total before discounts, in cents: what a percentage is worked out on. */
  total: number;
  /** Who serves the check; empty: whoever holds the session. */
  staff_id?: string | null;
}

export interface SuggestionOut {
  /** A tip is asked for at the charge; off, there is nothing to propose. */
  enabled: boolean;
  /** Another amount is allowed besides the suggestions. */
  allow_custom: boolean;
  /** Which suggestion comes chosen, 1 to 3; 0: «No tip». */
  preselected: 0 | 1 | 2 | 3;
  /** The payment method's three, in their order; none when off. */
  suggestions: SuggestedTipOut[];
  /** The name of whoever the tip goes to; empty: unassigned, or tips are off. */
  member_name: string;
}

/** A tip of a sale, by its id or its number, with its payment method; or, with ``pool``, cash to the pool. */
export interface TipAddIn {
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  sale_id?: string | null;
  /** The sale's number, when its id is not known. */
  sale?: string | null;
  /** Cash to the pool, of no sale nor person (counted from the jar). */
  pool?: boolean;
  /** Sales' payment method of the tip. */
  method_id?: string | null;
  /** Its name or its type (cash, card…), when its id is not known. */
  method?: string | null;
  /** The tip, in cents. */
  amount: number;
  /** Who it belongs to; empty: whoever served the sale. */
  member_id?: string | null;
}

export interface TipListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** A piece of the sale's number or of the person's name. */
  search?: string | null;
  /** Only this person's. */
  member_id?: string | null;
  /** Only those paid that way. */
  method_type?: 'cash' | 'card' | 'transfer' | 'other' | null;
  /** active or voided. */
  status?: 'active' | 'voided' | null;
  /** From this business day on. */
  date_from?: string | null;
  /** Up to this business day. */
  date_to?: string | null;
  /** Column to sort by. */
  sort?: 'created_at' | 'member_name' | 'amount' | 'status';
  /** Sort direction. */
  dir?: 'asc' | 'desc';
}

export interface TipOut {
  /** The tip's id. */
  id: string;
  /** Its sale; empty: to the pool. */
  sale_id: string | null;
  /** Its sale's number. */
  sale_number: string;
  /** To the pool, of no sale. */
  pool: boolean;
  /** Who it belongs to; empty: unassigned. */
  member_id: string | null;
  /** Their name. */
  member_name: string;
  /** Its payment method. */
  method_id: string;
  /** Its payment method's name in the reader's language. */
  method_name: string;
  /** cash, card, transfer or other. */
  method_type: 'cash' | 'card' | 'transfer' | 'other';
  /** In cents. */
  amount: number;
  /** active or voided. */
  status: 'active' | 'voided';
  /** It went into the approved split of its day, so it is neither adjusted nor voided until that day is reopened. */
  shared_out: boolean;
  /** When it was recorded. */
  created_at: string;
  /** Who recorded it. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  created_by_platform: boolean;
  /** When it was last adjusted. */
  adjusted_at: string | null;
  /** Who adjusted it. */
  adjusted_by: string;
  /** No person did it (adjusted_by): the platform (the system, an automation, a recovery). */
  adjusted_by_platform: boolean;
  /** Why. */
  adjust_reason: string;
  /** When it was voided. */
  voided_at: string | null;
  /** Who voided it (or its sale). */
  voided_by: string;
  /** No person did it (voided_by): the platform (the system, an automation, a recovery). */
  voided_by_platform: boolean;
  /** Why. */
  void_reason: string;
}

export interface TipOutIn {
  from_role_id?: string | null;
  /** Its name, when its id is not known. */
  from_role?: string | null;
  to_role_id?: string | null;
  /** Its name, when its id is not known. */
  to_role?: string | null;
  /** The percentage each person of the role that gives hands over. */
  percent: number | string;
  /** sales: of their day's sales without VAT; tips: of their day's tips. */
  base?: 'sales' | 'tips';
}

export interface TipOutOut {
  from_role_id: string;
  from_role_name: string;
  to_role_id: string;
  to_role_name: string;
  percent: string;
  base: 'sales' | 'tips';
}

export interface TipPatchIn {
  id?: string | null;
  /** Its sale's number, when its id is not known. */
  sale?: string | null;
  /** The right amount, in cents. */
  amount?: number | null;
  /** Who it belongs to. */
  member_id?: string | null;
  /** Why it changes. */
  reason: string;
}

/** A tip, by its id or by its sale's number (the one tip of that sale); the id wins. */
export interface TipRefIn {
  id?: string | null;
  /** Its sale's number, when its id is not known. */
  sale?: string | null;
}

export interface TipVoidIn {
  id?: string | null;
  /** Its sale's number, when its id is not known. */
  sale?: string | null;
  /** Why it is voided. */
  reason: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'tip.declaration.add': { input: DeclarationIn; output: DeclarationOut };
    'tip.payout.add': { input: PayoutIn; output: PayoutOut };
    'tip.payout.due': { input: PendingIn; output: PendingOut };
    'tip.policy.get': { input: Record<string, never>; output: PolicyOut };
    'tip.policy.preview': { input: PreviewIn; output: PreviewOut };
    'tip.pool.get': { input: PoolDayIn; output: PoolOut };
    'tip.pool.reopen': { input: PoolDayIn; output: PoolOut };
    'tip.pool.settle': { input: PoolDayIn; output: PoolOut };
    'tip.report.get': { input: ReportIn; output: ReportOut };
    'tip.report.mine': { input: Record<string, never>; output: MineOut };
    'tip.rule.create': { input: RuleIn; output: RuleOut };
    /** A rule, by its id or by its name; the id wins. */
    'tip.rule.delete': { input: RuleRefIn; output: RuleOut };
    /** A rule, by its id or by its name; the id wins. */
    'tip.rule.get': { input: RuleRefIn; output: RuleOut };
    /** Only what is sent changes; roles or tip-outs sent replace the rule's whole list. */
    'tip.rule.update': { input: RulePatchIn; output: RuleOut };
    'tip.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Only what is sent changes; ``null`` leaves a setting as it is. */
    'tip.settings.update': { input: SettingsPatchIn; output: SettingsOut };
    'tip.suggestion.get': { input: SuggestionIn; output: SuggestionOut };
    /** A tip of a sale, by its id or its number, with its payment method; or, with ``pool``, cash to the pool. */
    'tip.tip.add': { input: TipAddIn; output: TipOut };
    /** A tip, by its id or by its sale's number (the one tip of that sale); the id wins. */
    'tip.tip.get': { input: TipRefIn; output: TipOut };
    'tip.tip.list': { input: TipListIn; output: SalePage_TipOut_ };
    'tip.tip.update': { input: TipPatchIn; output: TipOut };
    'tip.tip.void': { input: TipVoidIn; output: TipOut };
  }
}
