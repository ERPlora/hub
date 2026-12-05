import { base64ToBlob } from '../../../../base/frontend/lib/data';
import { saveFile } from '../../../../base/frontend/lib/download';
import type { ExportFileOut } from '../operations';

export type ReportExportKind = 'pdf' | 'excel' | 'notebook';

export const REPORT_EXPORT_OPERATIONS = {
  pdf: 'reports.report.pdf',
  excel: 'reports.report.excel',
  notebook: 'reports.report.notebook',
} as const;

type Translate = (key: string, values?: Record<string, unknown>) => string;

export function saveReportExport(file: ExportFileOut, t: Translate): Promise<boolean> {
  return saveFile(file.filename, base64ToBlob(file.content_base64, file.content_type), t);
}
