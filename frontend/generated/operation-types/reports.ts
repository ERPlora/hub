// Written by `uv run pnpm gen:operation-types` from the API's OpenAPI document: do not edit it.
import type {} from '@erplora/ui/sdk';

export interface BlockChartIn {
  /** The block's id. */
  id: string;
  /** How its chart is shown, or `table`; empty, as its code drew it. */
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
  /** The block's id. */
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
  /** The block's id. */
  id: string;
  /** Its new place, from 1; past the last, the last. */
  position: number;
}

export interface BlockOut {
  /** The block's id. */
  id: string;
  /** The id of its report. */
  report_id: string;
  /** Its place in the report, from 1. */
  position: number;
  /** What it asked, in the person's words: its title. */
  request: string;
  /** The data it reads. */
  sources: SourceOut[];
  /** How its chart is shown, or `table`; empty, as its code drew it. */
  chart: '' | 'line' | 'bar' | 'list' | 'table';
  /** Whether it is on the Home of every device, as a panel. */
  pinned: boolean;
  /** The last result whoever asks calculated; none when someone else did, or nobody yet. */
  result: BlockResultOut | null;
}

export interface BlockRefIn {
  /** The block's id. */
  id: string;
}

export interface BlockResultOut {
  /** `done`, calculated; `empty`, no source has rows in the period; `failed`, see `error`. */
  status: 'done' | 'empty' | 'failed';
  /** The pieces of the result, in order: sentences, figures, tables, charts… */
  outputs: (TextOut | FigureOut | TableOut | ChartOut | ImageOut | FileOut)[];
  /** Why it failed; none unless `failed`. */
  error: BlockErrorOut | null;
  /** How long the calculation took, in milliseconds; none if nothing ran. */
  duration_ms: number | null;
  /** Whether a first code failed and a second came right. */
  corrected: boolean;
  /** When it was calculated, ISO 8601 with the UTC offset. */
  calculated_at: string;
}

export interface BlockRunIn {
  /** The block to change; leave it out for a new block. */
  block_id?: string | null;
  /** What the block answers, in the person's words and language, as its title, without naming a period (the report's sets it); for a change, only the change asked. */
  request: string;
  /** The data it reads, 1 to 4 sources. */
  sources: SourceIn[];
  /** A new title for the block changed, only when the person asks to rename it; else it keeps its own. */
  title?: string | null;
  /** Only when the person names a period: that one, which becomes the report's for every block. */
  period?: PeriodInGiven | null;
  /** The report the block is in. */
  report_id: string;
  /** The block asked again because its own calculation failed: its code is written anew from its request and its data, never changed from the code that failed. */
  again?: boolean;
  /** The chat's call the block is asked from; none from elsewhere. */
  for_call?: ForCallIn | null;
}

export interface BlockRunOut {
  /** The block's id. */
  id: string;
  /** The id of its report. */
  report_id: string;
  /** Its place in the report, from 1. */
  position: number;
  /** What it asked, in the person's words: its title. */
  request: string;
  /** The data it reads. */
  sources: SourceOut[];
  /** How its chart is shown, or `table`; empty, as its code drew it. */
  chart: '' | 'line' | 'bar' | 'list' | 'table';
  /** Whether it is on the Home of every device, as a panel. */
  pinned: boolean;
  /** The last result whoever asks calculated; none when someone else did, or nobody yet. */
  result: BlockResultOut | null;
  /** What the assistant hears of this calculation: its outputs, or why it failed. */
  told: string;
  /** The report's period the block counted: the one the request named, if any. */
  report_period: PeriodIn;
}

export interface ChartOut {
  /** A chart the app draws. */
  type: 'chart';
  /** `line`, `bar` or `list` (a list with bars), as its code drew it. */
  kind: 'line' | 'bar' | 'list';
  /** The chart's title; empty without one. */
  title: string;
  /** What each value is, in order: a day, a product. */
  labels: string[];
  /** One value per label; none where there is none. */
  values: (number | null)[];
  /** What its values are, with the formats of a figure. */
  format: 'currency' | 'number' | 'percent';
}

export interface DeletedOut {
  /** The id of what was deleted. */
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
  /** One value with what it is. */
  type: 'figure';
  /** What the value is: «Sales». */
  label: string;
  /** In units of its format: 1234.5 is 1,234.50 €, 21 is 21 %; none without one. */
  value: number | null;
  /** `currency` (the business's), `number` or `percent`. */
  format: 'currency' | 'number' | 'percent';
}

export interface FileOut {
  /** A file to download. */
  type: 'file';
  /** The file's name. */
  name: string;
  /** The file's type. */
  media_type: string;
  /** The file, in base64. */
  data: string;
}

/** The chat's call for a block, as the page that answers it hands it over: the ``continuation`` of the chat's turn that asked for it and the call's id, for its calculation to count in the message the chat already spent. */
export interface ForCallIn {
  /** The `continuation` of the chat's turn that asked. */
  continuation: string;
  /** The id of the chat's call that asked for the block. */
  call_id: string;
}

export interface ImageOut {
  /** A picture, such as a chart the app does not draw (a pie, a heat map). */
  type: 'image';
  /** The image's type: `image/png`. */
  media_type: string;
  /** The image, in base64. */
  data: string;
}

export interface PeriodIn {
  /** The dates its blocks count, moving with time (`this_month` opened next month is the new month); `custom`, its own days; empty, all of them. */
  period: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  /** The first day of a `custom` period. */
  period_from: string | null;
  /** The last day of a `custom` period. */
  period_to: string | null;
}

export interface PeriodInGiven {
  /** The dates its blocks count, moving with time (`this_month` opened next month is the new month); `custom`, its own days; empty, all of them. */
  period?: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  /** The first day of a `custom` period. */
  period_from?: string | null;
  /** The last day of a `custom` period. */
  period_to?: string | null;
}

/** A block on the Home, as its panel: the Home's list of panels takes its title and its props from it. */
export interface PinnedBlockOut {
  /** The block's id. */
  id: string;
  /** The name of its report: the panel's title. */
  title: string;
  /** What the block asked. */
  request: string;
}

export interface PinnedBlocksOut {
  /** The blocks on the Home, by report and in their order. */
  rows: PinnedBlockOut[];
}

export interface ReportCreateIn {
  /** The dates its blocks count, moving with time (`this_month` opened next month is the new month); `custom`, its own days; empty, all of them. */
  period?: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  /** The first day of a `custom` period. */
  period_from?: string | null;
  /** The last day of a `custom` period. */
  period_to?: string | null;
  /** Its name; empty until it is saved with one. */
  title?: string;
  /** The list a screen opens it with; leave it out: a report without one reads any data. */
  sources?: ReportSourceIn[];
}

export interface ReportDetailIn {
  /** The report's id. */
  id: string;
  /** How many items of the answer's list to leave out, to read on where a cut answer stopped. */
  offset?: number;
}

/** The report to copy: the same attempt sent again answers the copy it made. */
export interface ReportDuplicateIn {
  /** The report's id. */
  id: string;
  /** A key of the caller's own for THIS attempt (a new one per write, the same on a retry): asking again with it answers what the first try made and makes nothing else. */
  attempt_key?: string | null;
}

export interface ReportListIn {
  /** How many reports a page holds, 1 to 100. */
  limit?: number;
  /** How many reports to skip: the first of the page, from 0. */
  offset?: number;
  /** A piece of the name. */
  search?: string | null;
  /** By name or by last change; a leading «-» is descending. The most recently changed first by default. */
  sort?: 'updated_at' | '-updated_at' | 'title' | '-title';
}

export interface ReportOut {
  /** The report's id. */
  id: string;
  /** Its name; empty until it is saved with one. */
  title: string;
  /** Saved, for everybody who can see Reports; else a notebook only its opener sees. */
  saved: boolean;
  /** The lists it was opened with; empty, it reads any data. */
  sources: SourceOut[];
  /** The dates its blocks count. */
  period: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  /** The first day of a `custom` period; none for another. */
  period_from: string | null;
  /** The last day of a `custom` period; none for another. */
  period_to: string | null;
  /** When it last changed, ISO 8601 with the UTC offset. */
  updated_at: string;
  /** Its blocks, in their order. */
  blocks: BlockOut[];
}

export interface ReportPageOut {
  /** The reports of the page. */
  rows: ReportRowOut[];
  /** How many reports there are in every page together. */
  total: number;
  /** The page's size, as asked. */
  limit: number;
  /** How many reports were skipped, as asked. */
  offset: number;
}

export interface ReportPeriodIn {
  /** The report's id. */
  id: string;
  /** The dates its blocks count, moving with time (`this_month` opened next month is the new month); `custom`, its own days; empty, all of them. */
  period?: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  /** The first day of a `custom` period. */
  period_from?: string | null;
  /** The last day of a `custom` period. */
  period_to?: string | null;
}

export interface ReportRefIn {
  /** The report's id. */
  id: string;
}

export interface ReportRowOut {
  /** The report's id. */
  id: string;
  /** Its name. */
  title: string;
  /** How many blocks it has. */
  blocks: number;
  /** The dates its blocks count. */
  period: '' | 'today' | 'yesterday' | 'last_7_days' | 'last_30_days' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'this_year' | 'last_year' | 'custom';
  /** When it was last saved, ISO 8601 with the UTC offset. */
  saved_at: string;
  /** Who saved it last, by name. */
  saved_by: string;
  /** When it last changed, ISO 8601 with the UTC offset. */
  updated_at: string;
  /** When whoever asks last calculated one of its blocks; none if never. */
  calculated_at: string | null;
}

/** The data a notebook is opened with: a list and its filters, with those filters as the list showed them, and the list's name as its screen gives it. */
export interface ReportSourceIn {
  /** `sales`, `sale_lines`, `products`, `customers`, `invoices` or `cash_sessions`, or any app's list by the name of its read (`expense.expense.list`). */
  key: string;
  /** Filters of that list, by the names it takes; the report's period sets its dates. Empty: no filter. */
  params?: Record<string, unknown>;
  /** Each filter as the list showed it to the person («Card», «Total: 10 – 50»), for the notebook's header. */
  shown?: string[];
  /** The list's name as its screen gives it («Expenses»). */
  name?: string;
}

export interface ReportTitleIn {
  /** The report's id. */
  id: string;
  /** Its name, up to 120 characters. */
  title: string;
}

/** A source by its key, with the filters of its list (those its list takes, checked as it checks them): one of Reports' own sources, or any list of an app by the name of its read. */
export interface SourceIn {
  /** `sales`, `sale_lines`, `products`, `customers`, `invoices` or `cash_sessions`, or any app's list by the name of its read (`expense.expense.list`). */
  key: string;
  /** Filters of that list, by the names it takes; the report's period sets its dates. Empty: no filter. */
  params?: Record<string, unknown>;
}

export interface SourceInfoOut {
  /** The source's key, as `SourceIn` takes it: `sales`. */
  key: string;
  /** What a chip or a picker calls it: «Sales». */
  label: string;
  /** The list it reads: `sale.sale.list`. */
  operation: string;
  /** Whether the report's period filters it. */
  dated: boolean;
  /** The columns of its rows the person can see. */
  columns: string[];
}

export interface SourceListOut {
  /** Reports' own sources the person may read. */
  sources: SourceInfoOut[];
}

export interface SourceOut {
  /** The source's key, as `SourceIn` takes it (`sales`, `sale.sale.list`). */
  key: string;
  /** What a chip or a picker calls it: «Sales». */
  label: string;
  /** The filters of its list it is read with. */
  params: Record<string, unknown>;
  /** Each filter as its list showed it, for the notebook's header. */
  shown: string[];
  /** Its filters of its first and last day, which the report's period sets. */
  dates: string[];
}

export interface TableOut {
  /** A table of the result. */
  type: 'table';
  /** The column names, in order. */
  columns: string[];
  /** The rows, each with one value per column. */
  rows: unknown[][];
  /** The columns that hold amounts or percentages, by name, with a figure's formats. */
  formats: Record<string, 'currency' | 'number' | 'percent'>;
}

export interface TextOut {
  /** A sentence of the result. */
  type: 'text';
  /** The sentence, its dates and amounts written in the business's language. */
  text: string;
}

export interface ToolListIn {
  /** The report the notebook is on; none for a new one. */
  report_id?: string | null;
}

export interface ToolListOut {
  /** `run_block`, only when the person may read some source, and `cannot_answer`. */
  tools: ToolOut[];
}

export interface ToolOut {
  /** The tool's name: `run_block` or `cannot_answer`. */
  name: string;
  /** What the assistant is told it does. */
  description: string;
  /** Its arguments, as a JSON Schema. */
  parameters: Record<string, unknown>;
}

declare module '@erplora/ui/sdk' {
  interface Operations {
    /** Downloads one block of a report as a CSV: its table or, without one, the values of its chart, as the person who asks last calculated them. A block with neither is not found. ``reports.report.excel`` exports every table of the report. */
    'reports.block.csv': { input: BlockRefIn; output: BlockCsvOut };
    /** Deletes a block of a report for good; the blocks below it move up and the rest of the report stays. */
    'reports.block.delete': { input: BlockRefIn; output: DeletedOut };
    /** Copies a block of a report just below it, with the same result. Sent again with the same ``attempt_key``, it answers the copy it made. */
    'reports.block.duplicate': { input: BlockDuplicateIn; output: BlockOut };
    /** Moves a block of a report to another place in it; the others make room. */
    'reports.block.move': { input: BlockMoveIn; output: BlockOut };
    /** Puts a block of a saved report on the Home, as a panel of its own: one with a figure or a chart. */
    'reports.block.pin': { input: BlockRefIn; output: BlockOut };
    /** Lists the blocks of the saved reports that are on the Home as panels, by report and in their order: what each asked and the name of its report. */
    'reports.block.pinned': { input: Record<string, never>; output: PinnedBlocksOut };
    /** Calculates a block again with the data of now and the code it already has, without the assistant and without spending a message. The notebook's «Repeat the calculation» and «Retry», opening a report and changing its period use it; ``reports.block.run`` asks for a new or changed block in words. */
    'reports.block.recalculate': { input: BlockRefIn; output: BlockOut };
    /** Asks for a block in words: the Hub writes its code, calculates it and keeps it, new at the end of the report or changing the block ``block_id`` names. It answers the block with what the assistant hears of it (``told``): its outputs, or why it failed. Writing its code spends a message of the assistant; asked from the chat (``for_call``), it counts in the message the chat already spent. ``reports.block.recalculate`` calculates a block again without asking anew. */
    'reports.block.run': { input: BlockRunIn; output: BlockRunOut };
    /** Changes how a block's chart is shown: as lines, bars, a list with bars or a table; empty, as its code drew it. Nothing is calculated again. */
    'reports.block.set_chart': { input: BlockChartIn; output: BlockOut };
    /** Takes a block of a report off the Home of everybody; the block stays in its report. */
    'reports.block.unpin': { input: BlockRefIn; output: BlockOut };
    /** Opens a new empty report, a notebook only the person sees until it is saved with its name, in place of the one they had left unsaved. Each person has one unsaved notebook at most. It adds no block: ``reports.block.run`` asks for them. A screen's list with its filters can open it (``sources``); without one, its blocks read any data. */
    'reports.report.create': { input: ReportCreateIn; output: ReportOut };
    /** Deletes a report for good, with all its blocks; ``reports.block.delete`` deletes one block alone. */
    'reports.report.delete': { input: ReportRefIn; output: DeletedOut };
    /** Opens one report with its blocks in their order and the last result of each for the person who asks. Each block says what it asked, its chart and whether it is on the Home; its result, the sentence, the figures and the table as they came out for that person. A block with no result was never calculated by them. A result is as old as its `calculated_at`: opening the report on its page of Reports calculates every block with the data of now. ``reports.report.list`` finds the saved reports. */
    'reports.report.detail': { input: ReportDetailIn; output: ReportOut };
    /** Copies a report with all its blocks, already saved, with a name that says it is a copy. Sent again with the same ``attempt_key``, it answers the copy it made. */
    'reports.report.duplicate': { input: ReportDuplicateIn; output: ReportOut };
    /** Exports a report to an Excel spreadsheet, to download: a sheet with the figures and one per table, with the last results the person who asks calculated. Nothing is calculated for it. ``reports.report.pdf`` gives the same as a PDF. */
    'reports.report.excel': { input: ReportRefIn; output: ExportFileOut };
    /** Lists the saved reports of the business, most recently changed first, with how many blocks each has; searches by a piece of the name, a page at a time. Unsaved notebooks are not listed. ``reports.report.detail`` opens one report with its blocks. */
    'reports.report.list': { input: ReportListIn; output: ReportPageOut };
    /** Exports a report to PDF, to download: each block with the last result the person who asks calculated. Nothing is calculated for it. ``reports.report.excel`` gives the same as a spreadsheet. */
    'reports.report.pdf': { input: ReportRefIn; output: ExportFileOut };
    /** Changes the name of a report; unlike ``reports.report.save``, an unsaved notebook stays unsaved. */
    'reports.report.rename': { input: ReportTitleIn; output: ReportOut };
    /** Saves with its name a report that was open and unsaved, for everybody who can see Reports. Saving one already saved keeps its new name and who saved it last. ``reports.report.rename`` only changes the name. */
    'reports.report.save': { input: ReportTitleIn; output: ReportOut };
    /** Changes the period of a report, which sets the dates of all its blocks. Their results stay as they were until the report is opened on its page of Reports, which calculates every block again. */
    'reports.report.set_period': { input: ReportPeriodIn; output: ReportOut };
    /** Lists Reports' own sources of data the person may read, with their columns and whether the report's period filters them. They are the sales, their lines, the products, the customers, the invoices and the cash register sessions, each while its app is on. A notebook opened without a list takes its suggested questions from them. */
    'reports.source.list': { input: Record<string, never>; output: SourceListOut };
    /** Lists the tools the notebook's page of a report offers the assistant: ``run_block`` and ``cannot_answer``. ``run_block`` comes with the sources the person may read, only when there is one. Without ``report_id``, those of a notebook opened with no list. */
    'reports.tool.list': { input: ToolListIn; output: ToolListOut };
  }
}
