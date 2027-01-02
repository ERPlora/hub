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
  /** The declaration's id. */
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
  /** When it was first declared, ISO 8601 with its offset. */
  created_at: string;
  /** When it was last declared, ISO 8601 with its offset. */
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
  /** The id of an active payment method of Sales. */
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
  /** The payout's id. */
  id: string;
  /** The id in Staff of the person paid. */
  member_id: string;
  /** Their name. */
  member_name: string;
  /** Paid, in cents. */
  amount: number;
  /** cash: out of the open drawer; other: a bank transfer, the payroll… */
  way: 'cash' | 'other';
  /** The cash session it left; empty: paid another way. */
  session_id: string | null;
  /** What is still pending for that person after it, in cents. */
  pending: number;
  /** When it was paid, ISO 8601 with its offset. */
  created_at: string;
  /** Who paid it. */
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
  /** The person's id in Staff. */
  member_id: string;
  /** Their name. */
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
  /** The business day. */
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
  /** The id of the Staff role; empty when it is named by its name. */
  role_id?: string | null;
  /** The role's name, when its id is not known. */
  role?: string | null;
  /** Its points; 0 puts its people's tips in and gives them nothing. */
  points?: number | string;
}

export interface PoolRoleOut {
  /** The id of the Staff role. */
  role_id: string;
  /** The role's name in Staff. */
  role_name: string;
  /** Its points; 0: its people put their tips in and receive nothing. */
  points: string;
}

export interface PoolShareOut {
  /** The person's id in Staff. */
  member_id: string;
  /** Their name. */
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
  /** The person's id in Staff. */
  member_id: string;
  /** Their name. */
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
  /** The business day previewed. */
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
  /** The rule's id. */
  id: string;
  /** Its name, unique in the business. */
  name: string;
  /** hours: each person's points times their clocked hours that day; equal: their points alone. */
  split_by: 'hours' | 'equal';
  /** The roles of its pool, by name. */
  roles: PoolRoleOut[];
  /** Its tip-outs, by the names of their roles. */
  tip_outs: TipOutOut[];
  /** When it was created, ISO 8601 with its offset. */
  created_at: string;
  /** When it was last changed, ISO 8601 with its offset. */
  updated_at: string;
}

/** Only what is sent changes; roles or tip-outs sent replace the rule's whole list. */
export interface RulePatchIn {
  /** The rule's id; empty when it is named by its name. */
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
  /** The rule's id; empty when it is named by its name. */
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
  /** The id of the sale in Sales; empty with pool, or when the sale is named by its number. */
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
  /** The id of the Staff role that gives; empty when it is named by its name. */
  from_role_id?: string | null;
  /** Its name, when its id is not known. */
  from_role?: string | null;
  /** The id of the Staff role that receives; empty when it is named by its name. */
  to_role_id?: string | null;
  /** Its name, when its id is not known. */
  to_role?: string | null;
  /** The percentage each person of the role that gives hands over. */
  percent: number | string;
  /** sales: of their day's sales without VAT; tips: of their day's tips. */
  base?: 'sales' | 'tips';
}

export interface TipOutOut {
  /** The id of the Staff role that gives. */
  from_role_id: string;
  /** The name of the role that gives. */
  from_role_name: string;
  /** The id of the Staff role that receives. */
  to_role_id: string;
  /** The name of the role that receives. */
  to_role_name: string;
  /** The percentage each person of the role that gives hands over. */
  percent: string;
  /** sales: of their day's sales without VAT; tips: of their day's tips. */
  base: 'sales' | 'tips';
}

export interface TipPatchIn {
  /** The tip's id; empty when it is named by its sale's number. */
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
  /** The tip's id; empty when it is named by its sale's number. */
  id?: string | null;
  /** Its sale's number, when its id is not known. */
  sale?: string | null;
}

export interface TipVoidIn {
  /** The tip's id; empty when it is named by its sale's number. */
  id?: string | null;
  /** Its sale's number, when its id is not known. */
  sale?: string | null;
  /** Why it is voided. */
  reason: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Declares, in cents, the cash tips the caller received in hand during today's working day, outside the POS. One per working day: declaring again replaces it; it never enters the drawer and counts in the day's split. Refused without a working day today, with Time clock off or when the caller has no record of the team. */
    'tip.declaration.add': { input: DeclarationIn; output: DeclarationOut };
    /** Pays a team member their pending tips, in cents: everything pending unless an amount is given, never more. In cash it leaves the open drawer; another way (a transfer, the payroll) leaves the drawer alone. */
    'tip.payout.add': { input: PayoutIn; output: PayoutOut };
    /** What the business still owes each team member in tips, or one member, in cents: what is owed from approved days, what was paid and what is left. Read it before tip.payout.add. Owed are the approved days' shares less the cash declared, plus the tips recorded once their day was approved and, while there are no split rules, the person's own tips. */
    'tip.payout.due': { input: PendingIn; output: PendingOut };
    /** Lists the tip split rules, each with its pool of Staff roles and points and its tip-outs between roles. With no rule, each tip belongs to whoever served it. */
    'tip.policy.get': { input: Record<string, never>; output: PolicyOut };
    /** Previews the tip split of a business day (today by default) under the current rules, without saving anything. Per person: tips, declared cash, what they give, receive and keep; read it before tip.pool.settle. The pool's tips no rule takes come apart. With rules it needs Time clock on: who clocked in that day, and their hours. */
    'tip.policy.preview': { input: PreviewIn; output: PreviewOut };
    /** Reads one business day of the tip split: whether it is approved and, if so, each person's fixed share in cents and who approved it. An unapproved day's split is read with tip.policy.preview. */
    'tip.pool.get': { input: PoolDayIn; output: PoolOut };
    /** Reopens an approved business day of the tip split: the fixed shares are dropped, so its tips and declarations can change and it can be approved again. Refused once someone of that day has been paid. */
    'tip.pool.reopen': { input: PoolDayIn; output: PoolOut };
    /** Approves the tip split of a business day: each person's share under the current rules is fixed in cents and becomes pending to pay. Refused without rules, with no tips or with a working day still open. Once approved, that day's tips and declarations do not change, and the tip of a sale charged later is owed apart to whoever served it. tip.policy.preview shows the split before it is approved. */
    'tip.pool.settle': { input: PoolDayIn; output: PoolOut };
    /** Reports the team's active tips over a range of business days (today by default), by card, cash and other, per person or per clocked shift, with totals. Voided tips come apart; the caller's own are in tip.report.mine. By shift, the tips recorded outside every working day go in one line, and without Time clock on there are no lines (shifts_available is false). */
    'tip.report.get': { input: ReportIn; output: ReportOut };
    /** The caller's own active tips today and this week (from Monday), by card, cash and other, in cents. Their voided ones come apart, with what was paid and is still pending to them. Refused when the caller has no record of the team. */
    'tip.report.mine': { input: Record<string, never>; output: MineOut };
    /** Creates a tip split rule: a pool of Staff roles with points, shared by clocked hours or equally, and tip-outs between roles. It needs one of the two; a tip-out hands a percentage of sales or tips to another role. A role with 0 points puts in and receives nothing, and a role is in one pool only. */
    'tip.rule.create': { input: RuleIn; output: RuleOut };
    /** Deletes a tip split rule, by its id or its name, with its pool and its tip-outs; from then on its roles keep their own tips. */
    'tip.rule.delete': { input: RuleRefIn; output: RuleOut };
    /** Reads one tip split rule, by its id or its name: its pool's roles and points, how they share it and its tip-outs. Every rule at once is read with tip.policy.get. */
    'tip.rule.get': { input: RuleRefIn; output: RuleOut };
    /** Changes a tip split rule, by its id or its name: its name, how its pool is shared, or its roles or tip-outs, each list sent whole and replacing the old one. */
    'tip.rule.update': { input: RulePatchIn; output: RuleOut };
    /** Reads the charge's tip settings: asking for a tip, the preselected suggestion, allowing another amount and each payment method's three suggestions. */
    'tip.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes the charge's tip settings, only what is sent: asking for a tip, the preselected suggestion, another amount or a payment method's three suggestions. */
    'tip.settings.update': { input: SettingsPatchIn; output: SettingsOut };
    /** The tips the charge proposes for a payment method and a check total before discounts, in cents. It answers the three suggestions with what each comes to, the preselected one and who the tip goes to. */
    'tip.suggestion.get': { input: SuggestionIn; output: SuggestionOut };
    /** Records a tip in cents on a sale, by its id or number, with its payment method, or cash to the pool. It enters the open drawer as its own line; tip.tip.update and tip.tip.void change or cancel it later. Refused in cash with the drawer on and closed, and on a voided or wholly refunded sale. With the split of its day already approved, the tip of a sale is owed apart to whoever it belongs to, and one to the pool is refused. */
    'tip.tip.add': { input: TipAddIn; output: TipOut };
    /** Reads one tip, by its id or its sale's number: who it belongs to, its payment method, amount in cents, status and any adjustment or void with its reason. An employee reads only their own. */
    'tip.tip.get': { input: TipRefIn; output: TipOut };
    /** Lists the tips, newest first, a page at a time, searching by sale number or person and filtering by person, payment type, status and business days. An employee sees only their own. */
    'tip.tip.list': { input: TipListIn; output: SalePage_TipOut_ };
    /** Adjusts a tip, by its id or its sale's number, with a reason: its amount in cents or who it belongs to. The difference enters or leaves the open drawer; a voided tip does not change. A closed drawer session is never touched. */
    'tip.tip.update': { input: TipPatchIn; output: TipOut };
    /** Voids a tip, by its id or its sale's number, with a reason: what it put in the open drawer goes out again. It cannot be undone; a wrong amount is fixed with tip.tip.update instead. A closed drawer session is never touched. */
    'tip.tip.void': { input: TipVoidIn; output: TipOut };
  }
}
