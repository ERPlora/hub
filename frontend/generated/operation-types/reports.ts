// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BlockChartIn {
  id: string;
  /** How its chart is shown; empty, as the code drew it. */
  chart: '' | 'line' | 'bar' | 'list' | 'table';
}

/** The table of a block as a CSV, for the person to download. */
export interface BlockCsvOut {
  /** The file's name: what the block asked. */
  filename: string;
  /** The file's type, a CSV. */
  content_type: string;
  /** The file's contents, with a header row. */
  csv: string;
}

/** The block to copy: the same attempt sent again answers the copy it made. */
export interface BlockDuplicateIn {
  id: string;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
}

export interface BlockErrorOut {
  /** Why it failed: a code of the function's or of its data (`timeout`, `source_forbidden`…). */
  reason: string;
  /** What the person reads. */
  message: string;
}

export interface BlockMoveIn {
  id: string;
  /** Its new place, from 1; past the last, the last. */
  position: number;
}

export interface BlockOut {
  id: string;
  report_id: string;
  position: number;
  request: string;
  sources: SourceOut[];
  chart: '' | 'line' | 'bar' | 'list' | 'table';
  pinned: boolean;
  result: BlockResultOut | null;
}

export interface BlockRefIn {
  id: string;
}

export interface BlockResultOut {
  status: 'done' | 'empty' | 'failed';
  outputs: (TextOut | FigureOut | TableOut | ChartOut | ImageOut | FileOut)[];
  error: BlockErrorOut | null;
  duration_ms: number | null;
  corrected: boolean;
  calculated_at: string;
}

export interface BlockRunIn {
  /** The block to change; leave it out for a new block. */
  block_id?: string | null;
  /** What the block answers, in the person's words and language, as its title, without naming a period (the report's sets it); for a change, only the change asked. */
  request: string;
  sources: SourceIn[];
  /** A new title for the block changed, only when the person asks to rename it; else it keeps its own. */
  title?: string | null;
  /** Only when the person names a period: that one, which becomes the report's for every block. */
  period?: PeriodInGiven | null;
  report_id: string;
  /** The block asked again because its own calculation failed: its code is written anew from its request and its data, never changed from the code that failed. */
  again?: boolean;
  /** The chat's call the block is asked from; none from elsewhere. */
  for_call?: ForCallIn | null;
}

export interface BlockRunOut {
  id: string;
  report_id: string;
  position: number;
  request: string;
  sources: SourceOut[];
  chart: '' | 'line' | 'bar' | 'list' | 'table';
  pinned: boolean;
  result: BlockResultOut | null;
  /** What the assistant hears of this calculation: its outputs, or why it failed. */
  told: string;
  /** The report's period the block counted: the one the request named, if any. */
  report_period: PeriodIn;
}

export interface ChartOut {
  type: 'chart';
  kind: 'line' | 'bar' | 'list';
  title: string;
  labels: string[];
  values: (number | null)[];
  format: 'currency' | 'number' | 'percent';
}

export interface DeletedOut {
  id: string;
}

/** A report exported to a file, for the person to download. */
export interface ExportFileOut {
  /** The file's name: the report's. */
  filename: string;
  /** The file's type: a PDF or an Excel. */
  content_type: string;
  /** The file, in base64. */
  content_base64: string;
}

export interface FigureOut {
  type: 'figure';
  label: string;
  value: number | null;
  format: 'currency' | 'number' | 'percent';
}

export interface FileOut {
  type: 'file';
  name: string;
  media_type: string;
  data: string;
}

/** The chat's call for a block, as the page that answers it hands it over: the ``continuation`` of the chat's turn that asked for it and the call's id, for its calculation to count in the message the chat already spent. */
export interface ForCallIn {
  continuation: string;
  call_id: string;
}

export interface ImageOut {
  type: 'image';
  media_type: string;
  data: string;
}

export interface PeriodIn {
  /** The dates its blocks count; empty, all of them. */
  period: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  /** The first day of a `custom` period. */
  period_from: string | null;
  /** The last day of a `custom` period. */
  period_to: string | null;
}

export interface PeriodInGiven {
  /** The dates its blocks count; empty, all of them. */
  period?: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  /** The first day of a `custom` period. */
  period_from?: string | null;
  /** The last day of a `custom` period. */
  period_to?: string | null;
}

/** A block on the Home, as its panel: the Home's list of panels takes its title and its props from it. */
export interface PinnedBlockOut {
  id: string;
  /** The name of its report: the panel's title. */
  title: string;
  /** What the block asked. */
  request: string;
}

export interface PinnedBlocksOut {
  rows: PinnedBlockOut[];
}

export interface ReportCreateIn {
  /** The dates its blocks count; empty, all of them. */
  period?: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  /** The first day of a `custom` period. */
  period_from?: string | null;
  /** The last day of a `custom` period. */
  period_to?: string | null;
  title?: string;
  /** The list a screen opens it with; leave it out: a report without one reads any data. */
  sources?: ReportSourceIn[];
}

export interface ReportDetailIn {
  id: string;
  /** How many items of the answer's list to leave out, to read on where a cut answer stopped. */
  offset?: number;
}

/** The report to copy: the same attempt sent again answers the copy it made. */
export interface ReportDuplicateIn {
  id: string;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
}

export interface ReportListIn {
  limit?: number;
  offset?: number;
  search?: string | null;
  sort?: 'updated_at' | '-updated_at' | 'title' | '-title';
}

export interface ReportOut {
  id: string;
  title: string;
  saved: boolean;
  sources: SourceOut[];
  period: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  period_from: string | null;
  period_to: string | null;
  updated_at: string;
  blocks: BlockOut[];
}

export interface ReportPageOut {
  rows: ReportRowOut[];
  total: number;
  limit: number;
  offset: number;
}

export interface ReportPeriodIn {
  id: string;
  /** The dates its blocks count; empty, all of them. */
  period?: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  /** The first day of a `custom` period. */
  period_from?: string | null;
  /** The last day of a `custom` period. */
  period_to?: string | null;
}

export interface ReportRefIn {
  id: string;
}

export interface ReportRowOut {
  id: string;
  title: string;
  blocks: number;
  period: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  saved_at: string;
  saved_by: string;
  updated_at: string;
  calculated_at: string | null;
}

/** The data a notebook is opened with: a list and its filters, with those filters as the list showed them, and the list's name as its screen gives it. */
export interface ReportSourceIn {
  key: string;
  params?: Record<string, unknown>;
  /** Each filter as the list showed it to the person («Card», «Total: 10 – 50»), for the notebook's header. */
  shown?: string[];
  /** The list's name as its screen gives it («Expenses»). */
  name?: string;
}

export interface ReportTitleIn {
  id: string;
  title: string;
}

/** A source by its key, with the filters of its list (those its list takes, checked as it checks them): one of Reports' own sources, or any list of an app by the name of its read. */
export interface SourceIn {
  key: string;
  params?: Record<string, unknown>;
}

export interface SourceInfoOut {
  key: string;
  label: string;
  operation: string;
  dated: boolean;
  columns: string[];
}

export interface SourceListOut {
  sources: SourceInfoOut[];
}

export interface SourceOut {
  key: string;
  label: string;
  params: Record<string, unknown>;
  shown: string[];
  /** Its filters of its first and last day, which the report's period sets. */
  dates: string[];
}

export interface TableOut {
  type: 'table';
  columns: string[];
  rows: unknown[][];
  formats: Record<string, 'currency' | 'number' | 'percent'>;
}

export interface TextOut {
  type: 'text';
  text: string;
}

export interface ToolListIn {
  report_id?: string | null;
}

export interface ToolListOut {
  tools: ToolOut[];
}

export interface ToolOut {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** The CSV of one block of a report, to download: its table or, without one, the values of its chart, as the person who asks last calculated them. */
    'reports.block.csv': { input: BlockRefIn; output: BlockCsvOut };
    'reports.block.delete': { input: BlockRefIn; output: DeletedOut };
    /** Copies a block of a report just below it, with the same result. */
    'reports.block.duplicate': { input: BlockDuplicateIn; output: BlockOut };
    /** Moves a block of a report to another place in it; the others make room. */
    'reports.block.move': { input: BlockMoveIn; output: BlockOut };
    /** Puts a block of a saved report on the Home, as a panel of its own: one with a figure or a chart. */
    'reports.block.pin': { input: BlockRefIn; output: BlockOut };
    /** The blocks of the saved reports that are on the Home, by report and in their order: what each asked and the report it is in. */
    'reports.block.pinned': { input: Record<string, never>; output: PinnedBlocksOut };
    'reports.block.recalculate': { input: BlockRefIn; output: BlockOut };
    /** A block asked for in words (new, or changed when ``block_id`` comes), its code written on the Hub's side, calculated and kept, with what the assistant hears of it (``told``): its outputs, or why it failed. Asked from the chat (``for_call``), writing its code counts in the message the chat already spent. */
    'reports.block.run': { input: BlockRunIn; output: BlockRunOut };
    'reports.block.set_chart': { input: BlockChartIn; output: BlockOut };
    /** Takes a block of a report off the Home of everybody; the block stays in its report. */
    'reports.block.unpin': { input: BlockRefIn; output: BlockOut };
    /** A notebook, unsaved and its opener's; the one they had left unsaved goes, so each person has one at most. */
    'reports.report.create': { input: ReportCreateIn; output: ReportOut };
    'reports.report.delete': { input: ReportRefIn; output: DeletedOut };
    /** One report with its blocks in their order: what each one asked, its chart, whether it is on the Home and its last result, the sentence, the figures and the table as they came out for the person who asks. A block with no result was never calculated by them. A result is as old as its `calculated_at`: opening the report on its page of Reports calculates every block with the data of now. */
    'reports.report.detail': { input: ReportDetailIn; output: ReportOut };
    /** Copies a report with all its blocks, already saved, with a name that says it is a copy. */
    'reports.report.duplicate': { input: ReportDuplicateIn; output: ReportOut };
    /** The Excel spreadsheet of a report, to download: a sheet with the figures and one per table, with the last results the person who asks calculated. Nothing is calculated for it. */
    'reports.report.excel': { input: ReportRefIn; output: ExportFileOut };
    'reports.report.list': { input: ReportListIn; output: ReportPageOut };
    /** The PDF of a report, to download: each block with the last result the person who asks calculated. Nothing is calculated for it. */
    'reports.report.pdf': { input: ReportRefIn; output: ExportFileOut };
    /** Changes the name of a report. */
    'reports.report.rename': { input: ReportTitleIn; output: ReportOut };
    /** Saves with its name a report that was open and unsaved, for everybody who can see Reports. Saving one already saved keeps its new name and who saved it last. */
    'reports.report.save': { input: ReportTitleIn; output: ReportOut };
    'reports.report.set_period': { input: ReportPeriodIn; output: ReportOut };
    'reports.source.list': { input: Record<string, never>; output: SourceListOut };
    'reports.tool.list': { input: ToolListIn; output: ToolListOut };
  }
}
