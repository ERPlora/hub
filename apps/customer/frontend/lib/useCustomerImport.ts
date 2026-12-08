// «Import» of the customers (CUSTOMER-F08): reads the file, a CSV or an Excel (base's `table-file`), sends its rows in blocks of 50 to
// `customer.customer.import` one after the other and builds the summary: created, every skipped row
// with the server's reasons, the rows to review (a country it could not read) and any block the
// server refused (the next blocks still go: the ones already sent stay created). Every rule about a
// row is the server's; the live list and figures show the new cards by themselves.
import { useCommand } from '@erplora/ui/sdk';
import { ref, shallowRef } from 'vue';

import { type CsvRow, importBlocks, rowsFromTable } from './csvImport';
import { useCustomerI18n } from './useCustomerI18n';
import { readTableFile } from '../../../../base/frontend/lib/table-file';

export interface ImportLine {
  /** Line of the file (the header is line 1). */
  line: number;
  reasons: string[];
}

export interface ImportReport {
  total: number;
  created: number;
  skipped: ImportLine[];
  warnings: ImportLine[];
  /** Blocks the server refused, by their first and last line. */
  failed: { from: number; to: number; reason: string }[];
}

/** Why there is nothing to import: no customer in the file, or the file could not be read. */
export type ImportProblem = 'noRows' | 'unreadable';

/** The label of each column of a row the server may refuse, as the card's form names it. */
const COLUMN_LABELS: Record<string, string> = {
  name: 'customer.form.name',
  email: 'customer.form.email',
  phone: 'customer.form.phone',
  tax_id: 'customer.form.taxId',
  company_name: 'customer.form.company',
  address: 'customer.form.address',
  city: 'customer.form.city',
  postal_code: 'customer.form.postalCode',
  country: 'customer.form.country',
  avatar: 'customer.form.avatar',
  birthday: 'customer.form.birthday',
  anniversary: 'customer.form.anniversary',
  source: 'customer.form.source',
  lifecycle_stage: 'customer.form.stage',
  preferred_channel: 'customer.form.preferredChannel',
  notes: 'customer.form.notes',
};

export function useCustomerImport() {
  const { t } = useCustomerI18n();
  const { run } = useCommand('customer.customer.import');
  /** «Name: …»: the server's reason with the column it is about. */
  const reason = (field: string, message: string): string =>
    COLUMN_LABELS[field] ? `${t(COLUMN_LABELS[field])}: ${message}` : message;
  const importing = ref(false);
  const report = shallowRef<ImportReport | null>(null);
  const problem = ref<ImportProblem | null>(null);

  async function readRows(file: File): Promise<CsvRow[] | null> {
    try {
      return rowsFromTable(await readTableFile(file));
    } catch {
      problem.value = 'unreadable';
      return null;
    }
  }

  async function importFile(file: File): Promise<void> {
    report.value = null;
    problem.value = null;
    const rows = await readRows(file);
    if (!rows) return;
    if (rows.length === 0) {
      problem.value = 'noRows';
      return;
    }
    const out: ImportReport = { total: rows.length, created: 0, skipped: [], warnings: [], failed: [] };
    importing.value = true;
    try {
      for (const block of importBlocks(rows)) {
        try {
          const answer = await run({ rows: block.map((r) => r.row) });
          out.created += answer.created;
          for (const result of answer.rows) {
            const line = block[result.index]?.line ?? result.index + 2;
            const errors = Object.entries(result.errors).map(([field, message]) => reason(field, message));
            const warnings = Object.values(result.warnings);
            if (errors.length) out.skipped.push({ line, reasons: errors });
            if (warnings.length) out.warnings.push({ line, reasons: warnings });
          }
        } catch (error) {
          out.failed.push({
            from: block[0].line,
            to: block[block.length - 1].line,
            reason: error instanceof Error ? error.message : String(error),
          });
        }
      }
    } finally {
      importing.value = false;
      report.value = out;
    }
  }

  function dismiss(): void {
    report.value = null;
    problem.value = null;
  }

  return { importing, report, problem, importFile, dismiss };
}
