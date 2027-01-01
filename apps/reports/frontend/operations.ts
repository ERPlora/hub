// Types of apps/reports/schemas.py for the SDK (`useLive`, `useCommand`, `client.api.call`). Written by hand, as
// `frontend/sdk-types.ts` is: keep it in step with schemas.py and `frontend/generated/operations.json`.

/** One of Reports' own sources, or any list of an app by the name of its read (`expense.expense.list`). */
export type SourceKey = 'sales' | 'sale_lines' | 'products' | 'customers' | 'invoices' | 'cash_sessions' | (string & {});
export type PeriodKey =
  | ''
  | 'today'
  | 'yesterday'
  | 'last_7_days'
  | 'last_30_days'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'this_year'
  | 'last_year'
  | 'custom';
export type ChartKind = 'line' | 'bar' | 'list';
/** How a block's chart is shown: one of the kinds the function draws, or as a table; empty, as it was calculated. */
export type ChartView = '' | ChartKind | 'table';

export interface NoIn {
  [key: string]: never;
}

export interface SourceIn {
  key: SourceKey;
  /** The filters of its list, as its list takes them; never its paging or its order. */
  params?: Record<string, unknown>;
}

/** The data a notebook is opened with: a list and its filters, with those filters as the list showed them, and the
 *  list's name. Its days, among its filters, are the report's period when none is given. */
export interface ReportSourceIn extends SourceIn {
  shown?: string[];
  name?: string;
}

export interface SourceOut {
  key: string;
  /** What a chip or a picker calls it: «Sales». */
  label: string;
  params: Record<string, unknown>;
  /** The filters of the data a notebook was opened with, as its list showed them; none for a block's. */
  shown: string[];
  /** Its filters of its first and last day, which the report's period sets. */
  dates: string[];
}

export type Output =
  | { type: 'text'; text: string }
  | { type: 'figure'; label: string; value: number | null; format: 'currency' | 'number' | 'percent' }
  | { type: 'table'; columns: string[]; rows: unknown[][]; formats?: Record<string, 'currency' | 'number' | 'percent'> }
  | { type: 'chart'; kind: ChartKind; title: string; labels: string[]; values: (number | null)[]; format: 'currency' | 'number' | 'percent' }
  | { type: 'image'; media_type: string; data: string }
  | { type: 'file'; name: string; media_type: string; data: string };

export interface BlockResultOut {
  status: 'done' | 'empty' | 'failed';
  outputs: Output[];
  /** Why it failed (the calculation's: code_error, timeout, output_too_large, bad_request, runner_unavailable; its
   * data's: source_forbidden, source_unavailable, source_too_large; the assistant's: assistant.quota_exceeded,
   * assistant.unavailable), and what the person reads. */
  error: { reason: string; message: string } | null;
  duration_ms: number | null;
  corrected: boolean;
  calculated_at: string;
}

export interface BlockOut {
  id: string;
  report_id: string;
  position: number;
  request: string;
  sources: SourceOut[];
  chart: ChartView;
  /** On the Home of every device, as a panel. */
  pinned: boolean;
  /** The last result whoever asks calculated; none when someone else did, or nobody yet: recalculate it. */
  result: BlockResultOut | null;
}

/** A block on the Home, as its panel: `title` is its report's name. */
export interface PinnedBlockOut {
  id: string;
  title: string;
  request: string;
}

export interface PinnedBlocksOut {
  rows: PinnedBlockOut[];
}

export interface BlockRunOut extends BlockOut {
  /** What the assistant hears of this calculation: the page answers its tool `run_block` with it. */
  told: string;
  /** The report's period the block counted: the one the request named, which became the report's, if any. */
  report_period: ReportPeriod;
}

export interface ReportOut {
  id: string;
  title: string;
  saved: boolean;
  sources: SourceOut[];
  period: PeriodKey;
  period_from: string | null;
  period_to: string | null;
  updated_at: string;
  blocks: BlockOut[];
}

export interface ReportRowOut {
  id: string;
  title: string;
  blocks: number;
  period: PeriodKey;
  saved_at: string;
  /** Who saved it last, by name. */
  saved_by: string;
  updated_at: string;
  /** When whoever asks last calculated one of its blocks. */
  calculated_at: string | null;
}

export type ReportSort = 'updated_at' | '-updated_at' | 'title' | '-title';

export interface ReportListIn {
  limit?: number;
  offset?: number;
  search?: string | null;
  sort?: ReportSort;
}

export interface ReportPageOut {
  rows: ReportRowOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface PeriodIn {
  period?: PeriodKey;
  period_from?: string | null;
  period_to?: string | null;
}

/** A report's period as the Hub answers it. */
export type ReportPeriod = Pick<ReportOut, 'period' | 'period_from' | 'period_to'>;

export interface ReportCreateIn extends PeriodIn {
  title?: string;
  sources?: ReportSourceIn[];
}

/** A write that copies: the same key on a retry answers with the copy the first try made. */
export interface AttemptIn {
  attempt_key?: string;
}

export interface ReportRefIn {
  id: string;
}

export interface ReportTitleIn extends ReportRefIn {
  title: string;
}

export interface ReportPeriodIn extends PeriodIn {
  id: string;
}

/** The chat's call a block is asked from: the continuation of the chat's turn and the call's id. */
export interface ForCallIn {
  continuation: string;
  call_id: string;
}

export interface BlockRunIn {
  report_id: string;
  /** The block to change; none for a new block. */
  block_id?: string | null;
  request: string;
  sources: SourceIn[];
  /** A new title for the block changed, only when the person asks to rename it. */
  title?: string | null;
  /** The chat's call it is asked from; none from elsewhere. */
  for_call?: ForCallIn | null;
  /** Asked again because its own calculation failed: its code is written anew, never changed from the one that failed. */
  again?: boolean;
  /** The period the person named, which becomes the report's for every block; none when they named none. */
  period?: PeriodIn | null;
}

export interface BlockRefIn {
  id: string;
}

export interface BlockMoveIn extends BlockRefIn {
  position: number;
}

export interface BlockChartIn extends BlockRefIn {
  chart: ChartView;
}

export interface DeletedOut {
  id: string;
}

export interface SourceInfoOut {
  key: SourceKey;
  label: string;
  operation: string;
  dated: boolean;
  columns: string[];
}

export interface SourceListOut {
  sources: SourceInfoOut[];
}

export interface ToolListIn {
  report_id?: string | null;
}

export interface ToolOut {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

export interface ToolListOut {
  tools: ToolOut[];
}

/** A report exported to a file: a PDF or an Excel. */
export interface ExportFileOut {
  filename: string;
  content_type: string;
  content_base64: string;
}

/** The table of a block as a CSV. */
export interface BlockCsvOut {
  filename: string;
  content_type: string;
  csv: string;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    'reports.report.list': { input: ReportListIn; output: ReportPageOut };
    'reports.report.detail': { input: ReportRefIn; output: ReportOut };
    'reports.source.list': { input: NoIn; output: SourceListOut };
    'reports.tool.list': { input: ToolListIn; output: ToolListOut };
    'reports.report.create': { input: ReportCreateIn; output: ReportOut };
    'reports.report.save': { input: ReportTitleIn; output: ReportOut };
    'reports.report.rename': { input: ReportTitleIn; output: ReportOut };
    'reports.report.set_period': { input: ReportPeriodIn; output: ReportOut };
    'reports.report.duplicate': { input: ReportRefIn & AttemptIn; output: ReportOut };
    'reports.report.delete': { input: ReportRefIn; output: DeletedOut };
    'reports.block.run': { input: BlockRunIn; output: BlockRunOut };
    'reports.block.recalculate': { input: BlockRefIn; output: BlockOut };
    'reports.block.set_chart': { input: BlockChartIn; output: BlockOut };
    'reports.block.duplicate': { input: BlockRefIn & AttemptIn; output: BlockOut };
    'reports.block.move': { input: BlockMoveIn; output: BlockOut };
    'reports.block.delete': { input: BlockRefIn; output: DeletedOut };
    'reports.block.pin': { input: BlockRefIn; output: BlockOut };
    'reports.block.unpin': { input: BlockRefIn; output: BlockOut };
    'reports.block.pinned': { input: NoIn; output: PinnedBlocksOut };
    'reports.report.pdf': { input: ReportRefIn; output: ExportFileOut };
    'reports.report.excel': { input: ReportRefIn; output: ExportFileOut };
    'reports.block.csv': { input: BlockRefIn; output: BlockCsvOut };
  }
}
