// Types of base/schemas/approvals.py for the SDK (`useLive`, `useCommand`, `client.api.call`), written by
// hand: keep them in step with it and with `frontend/generated/operations.json`.

/** How an action of the record was let through: a manager's PIN or badge, or the role of whoever did it. */
export type ApprovalWay = 'pin' | 'badge' | 'role';

/** `base.ApprovalOut`: one action of the record (Employees › Approvals). */
export interface ApprovalRow {
  id: string;
  at: string;
  /** The action, in words, with the figures of what was done («Discount a line by 50 %»). */
  action: string;
  /** What the action is called, without figures: what the «Action» filter offers. */
  operation_label: string;
  operation: string;
  /** Who did it, or asked to. */
  requested_by: string;
  /** The platform did it, not a person. */
  requested_by_platform: boolean;
  /** Empty when whoever did it needed no approval. */
  approved_by: string;
  way: ApprovalWay;
  /** Whether it was done: an approval never used did nothing. */
  used: boolean;
  used_at: string | null;
}

/** `base.ApprovalExportIn`: the search and the filters Employees › Approvals keeps on screen, as its table holds them
 *  (only the active ones; `used` is `'true'` or `'false'`). */
export interface ApprovalExportQuery {
  search?: string;
  at_from?: string;
  at_to?: string;
  operation?: string;
  way?: string;
  used?: string;
}

/** The columns `base.approval.list` sorts by. */
export type ApprovalSort = 'at' | 'approved_by' | 'requested_by' | 'way' | 'used';

/** `base.ApprovalListIn`: a page of the record, with the export's search and filters. */
export interface ApprovalListQuery extends ApprovalExportQuery {
  sort?: ApprovalSort;
  dir?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

/** `base.ApprovalListOut`: a page of the record, how many the search and filters keep, and each action once. */
export interface ApprovalPage {
  approvals: ApprovalRow[];
  total: number;
  actions: { operation: string; label: string }[];
}

/** `base.ApprovalExportOut`: the CSV the server wrote. */
export interface ApprovalExport {
  filename: string;
  content_type: string;
  rows: number;
  csv: string;
}

/** `base.ApproverOut`: somebody who can approve the action, by name. */
export interface Approver {
  id: string;
  name: string;
  initials: string;
  /** How many digits their PIN has: their pad enters at the last one. */
  pin_length: number;
}

/** `base.ApprovalIn`: their person and PIN, or their badge. */
export interface ApprovalInput {
  operation: string;
  fingerprint: string;
  person?: string;
  pin?: string;
  badge?: string;
}

/** `base.ApprovalPassOut`: the pass of one use, and who approved. */
export interface ApprovalPass {
  token: string;
  approver: string;
  expires_in: number;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'base.approval.list': { input: ApprovalListQuery; output: ApprovalPage };
    'base.approval.approvers': { input: { operation: string }; output: { people: Approver[] } };
    'base.approval.export': { input: ApprovalExportQuery; output: ApprovalExport };
    'base.approval.approve': { input: ApprovalInput; output: ApprovalPass };
  }
}
