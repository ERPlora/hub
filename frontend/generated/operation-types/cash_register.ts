// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface AppLine {
  /** The app that recorded it, by its registry name (tip). */
  app: string;
  /** The line as the detail and the X/Z report name it, in the reader's language (Tips in cash). */
  label: string;
  /** In cents, with its sign: what was paid out of the drawer is negative. */
  amount: number;
}

export interface AutoCloseOut {
  /** The sessions closed now (none = nothing was due). */
  closed: SessionRow[];
}

export interface ClosingSummaryIn {
  /** The session's id; empty = the open one. */
  session_id?: string | null;
  /** Its number, e.g. S-261014-0001; empty = the open one. */
  session?: string | null;
  /** The counted cash, in cents, as it will be sent to close (required when the settings ask for the count). */
  closing_balance?: number | null;
}

/** What closing a session would give, before it closes: nothing is written. */
export interface ClosingSummaryOut {
  /** The id of the session that would close. */
  session_id: string;
  /** Its number, S-YYMMDD-NNNN: name it to close exactly this one. */
  number: string;
  /** Its drawer's name; empty = no drawer. */
  register_name: string;
  /** When it opened, ISO 8601 with its zone. */
  opened_at: string;
  /** Who opened it. */
  opened_by: string;
  /** No person did it (opened_by): the platform (the system, an automation, a recovery). */
  opened_by_platform: boolean;
  /** Its opening float, in cents. */
  opening_balance: number;
  /** The counted cash given, in cents; none = closing without a count. */
  closing_balance: number | null;
  /** The cash there should be now, in cents; none when a blind count hides it from the reader. */
  expected_balance: number | null;
  /** Counted − expected, in cents (positive = over, negative = short); none without a count or when the expected is hidden. */
  difference: number | null;
  /** A blind count hides the expected (and so the difference) from the reader: never guess them. */
  expected_hidden: boolean;
  /** The settings ask for the count to close. */
  require_closing_balance: boolean;
  /** What is still pending at the close (the shift review). */
  pending: ShiftReviewOut;
}

export interface CountAddIn {
  /** The session's id; empty = the open one. */
  session_id?: string | null;
  /** Its number, e.g. S-261014-0001; empty = the open one. */
  session?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** closing (end of the shift) or opening (check the float). */
  type?: 'opening' | 'closing';
  /** The notes and coins counted; the server adds them up. */
  denominations?: Denominations | null;
  /** The total counted, in cents, when not counted by notes and coins; it prevails. */
  total?: number | null;
  /** Notes of the count. */
  notes?: string;
}

export interface CountListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** The session's id. */
  session_id?: string | null;
  /** The session's number, when the id is not known. */
  session?: string | null;
  /** Column to sort by. */
  sort?: 'counted_at' | 'total' | 'type';
  /** Sort direction: desc (newest or largest first) or asc. */
  dir?: 'asc' | 'desc';
}

export interface CountOut {
  /** The count's id. */
  id: string;
  /** Its session's id. */
  session_id: string;
  /** opening (checking the float) or closing (end of the shift). */
  type: 'opening' | 'closing';
  /** Total counted, in cents. */
  total: number;
  /** The notes and coins counted: bills and coins, face value in major units → how many; empty when only a total was given. */
  denominations: Record<string, Record<string, number>>;
  /** Notes of the count. */
  notes: string;
  /** When it was counted, ISO 8601 with its zone. */
  counted_at: string;
  /** Who counted. */
  counted_by: string;
  /** No person did it (counted_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
}

export interface CurrencyOut {
  /** The business's currency, ISO 4217. */
  currency: string;
  /** Its decimals: 2 in EUR, 0 in JPY, 3 in KWD. */
  decimals: number;
  /** Its notes, largest first (face value in major units); empty = no table. */
  bills: string[];
  /** Its coins, largest first (face value in major units); empty = no table. */
  coins: string[];
}

export interface CurrentOut {
  /** The cash register is on: cash should only be charged with a session open. */
  required: boolean;
  /** The open session; empty = the drawer is closed. */
  session: SessionRow | null;
  /** The cut-off the open session should have closed at, ISO 8601 with its zone; empty = not due. */
  auto_close_at: string | null;
  /** Sale lines that fell in no shift: with the drawer closed, after a forgotten shift's cut-off, or confirmed while the last one was closing. */
  unassigned_count: number;
  /** Their cash, in cents (what they put in or took out). */
  unassigned_cash: number;
}

export interface Denominations {
  /** Notes: face value in major units («50») → how many. */
  bills?: Record<string, number>;
  /** Coins: face value in major units («0.50») → how many. */
  coins?: Record<string, number>;
}

export interface MovementAddIn {
  /** The session's id; empty = the open one. */
  session_id?: string | null;
  /** Its number, e.g. S-261014-0001; empty = the open one. */
  session?: string | null;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
  /** in (cash brought in) or out (cash taken out). */
  type: 'in' | 'out';
  /** How much, in cents, always positive: the type gives the sign. */
  amount: number;
  /** cash by default; card, transfer or other do not count for the drawer. */
  method_type?: 'cash' | 'card' | 'transfer' | 'other';
  /** Why: a supplier paid, change brought in… */
  description?: string;
  /** Only another app that records its own lines (tip), by its registry name: they show apart from cash in and out. Empty when a person records it. */
  app?: string | null;
}

export interface MovementListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** The session's id. */
  session_id?: string | null;
  /** The session's number, when the id is not known. */
  session?: string | null;
  /** Instead of a session: the sale lines that fell in no shift (as session.current counts them). */
  unassigned?: boolean;
  /** Part of the concept, of the document's number or of the sale's. */
  search?: string | null;
  /** Only lines of this type: in or out (by hand), sale, refund or void. */
  type?: 'in' | 'out' | 'sale' | 'refund' | 'void' | null;
  /** Only lines of this payment method type: cash, card, transfer or other. */
  method_type?: 'cash' | 'card' | 'transfer' | 'other' | null;
  /** Amount at least, in cents. */
  amount_min?: number | null;
  /** Amount at most, in cents. */
  amount_max?: number | null;
  /** Column to sort by. */
  sort?: 'created_at' | 'amount' | 'type' | 'method_type';
  /** Sort direction: desc (newest or largest first) or asc. */
  dir?: 'asc' | 'desc';
}

export interface MovementRow {
  /** The app that recorded it as its own (tip); empty = by hand, or a sale's. */
  app: string;
  /** That app's name in the reader's language (Tips); empty without one. */
  app_name: string;
  /** Stable key of the line: the movement's id, or its sale line («sale-…», «void-…», «refund-…»). */
  key: string;
  /** Its session's id; empty = it fell in none. */
  session_id: string | null;
  /** in or out (cash brought in or taken out by hand), sale, refund or void. */
  type: 'in' | 'out' | 'sale' | 'refund' | 'void';
  /** Amount in cents, never negative. */
  amount: number;
  /** With its sign: out, refunds and voids are negative. */
  signed_amount: number;
  /** cash, card, transfer or other: only cash is in the drawer. */
  method_type: 'cash' | 'card' | 'transfer' | 'other';
  /** The payment method's name as Sales calls it. */
  method_name: string;
  /** The concept written by hand. */
  description: string;
  /** The sale of a sale, void or refund line. */
  sale_id: string | null;
  /** That sale's number; empty for a line written by hand. */
  sale_number: string;
  /** The number of that sale's ticket or invoice, the one its paper prints; empty while it has none. */
  document_number: string;
  /** That sale's document: ticket or invoice. */
  document_type: string;
  /** Comps of that sale at cost, in cents (empty without the costs). */
  gift_total: number | null;
  /** When it was recorded, ISO 8601 with its zone. */
  created_at: string;
  /** Who recorded it, or charged the sale. */
  created_by: string;
  /** No person did it (created_by): the platform (the system, an automation, a recovery). */
  by_platform: boolean;
}

export interface Page_CountOut_ {
  /** The rows of this page. */
  rows: CountOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_MovementRow_ {
  /** The rows of this page. */
  rows: MovementRow[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_RegisterOut_ {
  /** The rows of this page. */
  rows: RegisterOut[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface Page_SessionRow_ {
  /** The rows of this page. */
  rows: SessionRow[];
  /** Rows that match, in every page. */
  total: number;
  /** Rows per page asked. */
  limit: number;
  /** Rows skipped. */
  offset: number;
}

export interface RegisterGetIn {
  /** The drawer's id. */
  register_id: string;
}

export interface RegisterIn {
  /** The drawer's name, e.g. Bar; no other drawer may have it. */
  name: string;
}

export interface RegisterListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Part of the drawer's name, whatever its capitals. */
  search?: string | null;
  /** Only active (true) or inactive (false) drawers; empty = both. */
  is_active?: boolean | null;
}

export interface RegisterOut {
  /** The drawer's id. */
  id: string;
  /** Its name. */
  name: string;
  /** It can be chosen when opening a session. */
  is_active: boolean;
}

export interface RegisterUpdateIn {
  /** The drawer's id. */
  register_id?: string | null;
  /** Its current name, when the id is not known. */
  register_name?: string | null;
  /** Its new name; empty = it keeps its name. */
  name?: string | null;
  /** Activate (true) or deactivate (false) it; empty = as it is. */
  is_active?: boolean | null;
}

export interface SessionCloseIn {
  /** The session's id; empty = the open one. */
  session_id?: string | null;
  /** Its number, e.g. S-261014-0001; empty = the open one. */
  session?: string | null;
  /** The counted cash, in cents (required when the settings ask for the count). */
  closing_balance?: number | null;
  /** Notes of the closing. */
  closing_notes?: string;
}

export interface SessionGetIn {
  /** The session's id. */
  session_id?: string | null;
  /** Its number, e.g. S-261014-0001, when the id is not known. */
  session?: string | null;
}

export interface SessionListIn {
  /** Rows per page, 1 to 100. */
  limit?: number;
  /** Rows to skip. */
  offset?: number;
  /** Part of the session number. */
  search?: string | null;
  /** Exactly this session number. */
  number?: string | null;
  /** Only open sessions (the shift running now) or closed ones. */
  status?: 'open' | 'closed' | null;
  /** Only the sessions of this drawer, by its id. */
  register_id?: string | null;
  /** Opened on this business day or later, YYYY-MM-DD. */
  opened_from?: string | null;
  /** Opened on this business day or earlier, YYYY-MM-DD. */
  opened_to?: string | null;
  /** Opening float at least, in cents. */
  opening_min?: number | null;
  /** Opening float at most, in cents. */
  opening_max?: number | null;
  /** Expected cash at least, in cents (closed sessions). */
  expected_min?: number | null;
  /** Expected cash at most, in cents (closed sessions). */
  expected_max?: number | null;
  /** Counted cash at least, in cents. */
  counted_min?: number | null;
  /** Counted cash at most, in cents. */
  counted_max?: number | null;
  /** Difference at least, in cents (negative = short). */
  difference_min?: number | null;
  /** Difference at most, in cents (negative = short): -1 lists the sessions that came out short. */
  difference_max?: number | null;
  /** Column to sort by. */
  sort?: 'opened_at' | 'number' | 'status' | 'opening_balance' | 'expected_balance' | 'closing_balance' | 'difference' | 'closed_at';
  /** Sort direction: desc (newest or largest first) or asc. */
  dir?: 'asc' | 'desc';
}

export interface SessionOpenIn {
  /** The drawer's id. */
  register_id?: string | null;
  /** The drawer's name; with a single active drawer it is chosen alone. */
  register_name?: string | null;
  /** The cash in the drawer at the start, in cents; empty = 0. */
  opening_balance?: number | null;
  /** Notes of the opening. */
  opening_notes?: string;
}

export interface SessionOut {
  /** The session's id. */
  id: string;
  /** Its number, S-YYMMDD-NNNN. */
  number: string;
  /** The business day it opened on, YYYY-MM-DD. */
  business_day: string;
  /** open (the shift running now) or closed. */
  status: 'open' | 'closed';
  /** Its drawer's id; empty = no drawer. */
  register_id: string | null;
  /** Its drawer's name; empty = no drawer. */
  register_name: string;
  /** When it opened, ISO 8601 with its zone. */
  opened_at: string;
  /** Who opened it. */
  opened_by: string;
  /** No person did it (opened_by): the platform (the system, an automation, a recovery). */
  opened_by_platform: boolean;
  /** Opening float, in cents. */
  opening_balance: number;
  /** When it closed, ISO 8601 with its zone; empty while open. */
  closed_at: string | null;
  /** Who closed it; empty = closed by itself. */
  closed_by: string;
  /** No person did it (closed_by): the platform (the system, an automation, a recovery). */
  closed_by_platform: boolean;
  /** Counted cash, in cents; empty while open or closed without a count. */
  closing_balance: number | null;
  /** Expected cash in cents: live while open (empty when a blind count hides it), frozen once closed. */
  expected_balance: number | null;
  /** Counted − expected, in cents (negative = short). */
  difference: number | null;
  /** It closed by itself at the cut-off. */
  auto_closed: boolean;
  /** A blind count hides its expected cash from the reader. */
  expected_hidden: boolean;
  /** Still open past the daily cut-off: opening a new session closes it first. */
  auto_close_due: boolean;
  /** Notes written when opening. */
  opening_notes: string;
  /** Notes written when closing. */
  closing_notes: string;
  /** The figures of the session. */
  summary: SessionSummary;
}

export interface SessionPrintOut {
  /** Which report: x (partial, the session is open) or z (the closing, the session is closed). */
  report: 'x' | 'z';
  /** Its job in the receipt printer's queue. */
  job_id: string;
  /** The printer that will print it; none = the first device with a receipt printer. */
  printer: string | null;
  /** True: queued, but nothing has come out yet, as no device that prints it is on now (none is set up in Printing › Devices, or the ones there gave no news in the last 90 s): it waits in the queue and prints once one is. */
  waits_for_device: boolean;
}

export interface SessionRow {
  /** The session's id. */
  id: string;
  /** Its number, S-YYMMDD-NNNN. */
  number: string;
  /** The business day it opened on, YYYY-MM-DD. */
  business_day: string;
  /** open (the shift running now) or closed. */
  status: 'open' | 'closed';
  /** Its drawer's id; empty = no drawer. */
  register_id: string | null;
  /** Its drawer's name; empty = no drawer. */
  register_name: string;
  /** When it opened, ISO 8601 with its zone. */
  opened_at: string;
  /** Who opened it. */
  opened_by: string;
  /** No person did it (opened_by): the platform (the system, an automation, a recovery). */
  opened_by_platform: boolean;
  /** Opening float, in cents. */
  opening_balance: number;
  /** When it closed, ISO 8601 with its zone; empty while open. */
  closed_at: string | null;
  /** Who closed it; empty = closed by itself. */
  closed_by: string;
  /** No person did it (closed_by): the platform (the system, an automation, a recovery). */
  closed_by_platform: boolean;
  /** Counted cash, in cents; empty while open or closed without a count. */
  closing_balance: number | null;
  /** Expected cash in cents: live while open (empty when a blind count hides it), frozen once closed. */
  expected_balance: number | null;
  /** Counted − expected, in cents (negative = short). */
  difference: number | null;
  /** It closed by itself at the cut-off. */
  auto_closed: boolean;
  /** A blind count hides its expected cash from the reader. */
  expected_hidden: boolean;
  /** Still open past the daily cut-off: opening a new session closes it first. */
  auto_close_due: boolean;
}

export interface SessionSummary {
  /** Lines of the session. */
  movement_count: number;
  /** Opening float, in cents. */
  opening_balance: number;
  /** Sales of every payment method, in cents, as charged with taxes included (empty when hidden). */
  total_sales: number | null;
  /** Sales in cash, in cents (empty when hidden). */
  cash_sales: number | null;
  /** Sales by card, in cents (empty when hidden). */
  card_sales: number | null;
  /** Sales by transfer or other methods, in cents (empty when hidden). */
  other_sales: number | null;
  /** Refunds and voids, every method, in cents (empty when hidden). */
  total_refunds: number | null;
  /** Money brought in by hand, in cents (empty when hidden). */
  total_cash_in: number | null;
  /** Money taken out by hand, in cents (empty when hidden). */
  total_cash_out: number | null;
  /** Comps of the shift at cost, in cents, not cash (empty when hidden or without the costs). */
  total_gifts: number | null;
  /** What other apps recorded (tips), apart from cash in and out: by app, what came in by payment method and what was paid out; only cash counts for the expected (empty when hidden). */
  app_lines: AppLine[] | null;
  /** Expected cash, in cents (empty when hidden). */
  expected_cash: number | null;
  /** Counted cash, in cents (closed sessions). */
  counted: number | null;
  /** Counted − expected, in cents (closed sessions; negative = short). */
  difference: number | null;
}

export interface SettingsOut {
  /** The cash register is on: Sales asks for an open session before charging in cash. */
  enable_cash_register: boolean;
  /** A session cannot open without an opening float above zero. */
  require_opening_balance: boolean;
  /** A session cannot close without the counted cash. */
  require_closing_balance: boolean;
  /** A cash-out may leave the expected cash below zero. */
  allow_negative_balance: boolean;
  /** Blind count: whoever counts does not see the expected cash of an open session, unless allowed. */
  require_blind_count: boolean;
  /** A session still open at the cut-off hour closes by itself. */
  auto_close_enabled: boolean;
  /** The cut-off hour of the daily auto-close, business time, «04:00». */
  auto_close_time: string;
  /** When they were last saved, ISO 8601 with its zone; empty = the factory values. */
  updated_at: string | null;
}

export interface SettingsPatchIn {
  /** The cash register is on: Sales asks for an open session before charging in cash. */
  enable_cash_register?: boolean | null;
  /** Require an opening float above zero to open a session. */
  require_opening_balance?: boolean | null;
  /** Require the counted cash to close a session. */
  require_closing_balance?: boolean | null;
  /** Allow a cash-out to leave the drawer below zero. */
  allow_negative_balance?: boolean | null;
  /** Blind count: whoever counts does not see the expected cash of an open session. */
  require_blind_count?: boolean | null;
  /** Daily auto-close: a session still open at the cut-off hour closes by itself. */
  auto_close_enabled?: boolean | null;
  /** The cut-off hour of the daily auto-close, business time, «00:00» to «23:00». */
  auto_close_time?: string | null;
}

/** What is still open when the drawer closes: it warns, it never prevents. */
export interface ShiftReviewOut {
  /** Checks still open in Sales. */
  open_checks: number;
  /** Their titles, at most 20. */
  open_check_labels: string[];
  /** Kitchen tickets not served yet: being cooked or waiting at the pass. */
  unserved: number;
  /** Their table or number, at most 20. */
  unserved_labels: string[];
  /** Prints that did not come out: waiting or failed. */
  prints: number;
  /** The printing functions they wait in: receipt, kitchen, bar or label. */
  print_usages: string[];
  /** One of these could not be read (no permission or a failure): the review may be incomplete. */
  incomplete: boolean;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Records a count of the drawer in the open session: opening (checking the float) or closing (end of the shift); it closes nothing by itself. The notes and coins go by face value in major units of the business's currency and the server adds them up; a total in cents, when sent, prevails. The same attempt_key sent again answers the count already recorded, never a second one. */
    'cash_register.count.add': { input: CountAddIn; output: CountOut };
    /** Lists the counts of a cash session (by its id or number), newest first: opening or closing, the total counted in cents and its notes and coins. While the session is open, a blind count shows whoever may not see the expected cash only their own counts. */
    'cash_register.count.list': { input: CountListIn; output: Page_CountOut_ };
    /** Reads the business's currency (ISO 4217), its decimals and its notes and coins, largest first, by face value in major units. cash_register.count.add takes the notes and coins of a count by these face values. */
    'cash_register.currency.get': { input: Record<string, never>; output: CurrencyOut };
    /** Records cash brought into the drawer (in: change from the safe) or taken out (out: a supplier paid, money to the bank) in the open session. The amount is in cents and always positive: the type gives the sign. Cash by default; card, transfer or other do not count for the drawer. A cash-out that would leave the drawer below zero is refused unless the settings allow it. The same attempt_key sent again answers the line already recorded, never a second one. */
    'cash_register.movement.add': { input: MovementAddIn; output: MovementRow };
    /** Lists a cash session's lines (by its id or number), newest first: cash in and out, by hand or by another app (tips), and the sales, voids and refunds in it. With unassigned=true it lists instead the sale lines that fell in no shift. Search by concept, document number or sale number; filter by line type, payment method type and amount in cents. A blind count shows whoever may not see the expected cash only the hand-written lines of an open session. */
    'cash_register.movement.list': { input: MovementListIn; output: Page_MovementRow_ };
    /** Creates a drawer, one per physical cash drawer (Bar, Terrace), offered from then on when opening a session. It is born active. Two drawers never share a name (capitals do not count): a taken name is refused. cash_register.register.update renames or deactivates it; a drawer is never deleted. */
    'cash_register.register.create': { input: RegisterIn; output: RegisterOut };
    /** Reads one drawer by its id: its name and whether it is active, that is, offered when opening a session. cash_register.register.list finds drawers by part of their name. */
    'cash_register.register.get': { input: RegisterGetIn; output: RegisterOut };
    /** Lists the business's drawers (Bar, Terrace…) by name, A to Z, a page at a time: part of the name and active or inactive narrow the list. A drawer is the physical cash drawer a session opens at; cash_register.register.get reads one by its id. */
    'cash_register.register.list': { input: RegisterListIn; output: Page_RegisterOut_ };
    /** Renames a drawer, or deactivates it (no longer offered when opening a session) and activates it again. The drawer is named by its id or by its current name. A name another drawer already has is refused, and a drawer is never deleted. */
    'cash_register.register.update': { input: RegisterUpdateIn; output: RegisterOut };
    /** Runs the daily auto-close now: with it on, every session still open from before the last cut-off closes at that cut-off, without a count. The system runs it by itself at the cut-off hour. With the auto-close off or nothing due, nothing changes and the list of closed sessions comes back empty. */
    'cash_register.session.auto_close': { input: Record<string, never>; output: AutoCloseOut };
    /** Closes a cash session (the open one unless its number is given) with the cash counted in the drawer, in cents, and closing notes. The expected cash, the counted one and their difference (negative = short) are frozen for good. The count is required unless the settings do not ask for it. A closed session is never reopened. cash_register.session.closing_summary gives the same figures without closing. */
    'cash_register.session.close': { input: SessionCloseIn; output: SessionRow };
    /** What closing a cash session (the open one unless its number is given) would give with the cash counted, before closing it; it changes nothing. It answers the session's number, the counted cash and, unless a blind count hides them from the reader, the expected cash and the difference in cents (negative = short); and what is still pending at the close: open checks, kitchen tickets not served, prints that did not come out. cash_register.session.close closes. When the settings require the count and none is given, it is refused. */
    'cash_register.session.closing_summary': { input: ClosingSummaryIn; output: ClosingSummaryOut };
    /** Reads whether the drawer is open now: the open session with its live expected cash, whether the cash register is on and whether its cut-off has passed. With the cut-off passed, the open session takes nothing more until it is closed. It also counts the sale lines that fell in no shift and their cash, in cents. A blind count hides the expected cash from whoever may not see it; cash_register.session.get gives a session's full report. */
    'cash_register.session.current': { input: Record<string, never>; output: CurrentOut };
    /** Reads one cash session by its id or number with its report: float, sales by payment method, refunds, cash in and out, expected, counted and difference. A session number reads S-261014-0001. It also says who opened and closed it, its drawer, its notes, what other apps recorded apart (tips) and the comps at cost; amounts in cents. A blind count hides an open session's expected cash from whoever may not see it. */
    'cash_register.session.get': { input: SessionGetIn; output: SessionOut };
    /** Lists the cash sessions (the shifts of the drawer), newest first by default, filtered by number, status, drawer, business days and amounts. Amounts are in cents of the business's currency, and a difference below zero means the drawer came out short. Without permission to see every session, only the reader's own and the open one are listed; a blind count hides the open session's expected cash from whoever may not see it. */
    'cash_register.session.list': { input: SessionListIn; output: Page_SessionRow_ };
    /** Opens the cash session (the shift of the drawer) with its opening float in cents and its drawer, by id or name; a single active drawer is taken alone. One session is open at a time in the business, numbered by the system S-YYMMDD-NNNN. A session forgotten past the daily cut-off is closed by itself first. When the settings require an opening float, none or zero is refused. */
    'cash_register.session.open': { input: SessionOpenIn; output: SessionRow };
    /** Prints the report of a cash session (by its id or number) on the receipt printer: the partial report (X) while it is open, the closing (Z) once closed. The report carries its float, sales by payment method, refunds, cash in and out, tips, comps, expected, counted and difference. Without an active receipt printer it fails with the reason and nothing is printed. A blind count keeps an open session's report from whoever may not see the expected cash. waits_for_device is true when it waits in the queue for a device to print it. */
    'cash_register.session.print': { input: SessionGetIn; output: SessionPrintOut };
    /** Reads how the cash register works: on or off, opening float and closing count required, negative balance, blind count and the daily auto-close hour. Until the settings are first saved it answers the factory values, with updated_at empty. cash_register.settings.update changes them. */
    'cash_register.settings.get': { input: Record<string, never>; output: SettingsOut };
    /** Changes how the cash register works, field by field: a field not sent keeps its value, and the answer is every setting as saved. It covers turning the cash register on or off, the opening float and the closing count required, a negative balance, the blind count and the daily auto-close with its whole hour in business time. cash_register.settings.get reads them without changing anything. */
    'cash_register.settings.update': { input: SettingsPatchIn; output: SettingsOut };
  }
}
