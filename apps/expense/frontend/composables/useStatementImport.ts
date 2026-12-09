// Importing a bank statement from its Excel or CSV: the file is read here, on the device (`readTableFile`), its
// header and columns recognised (`statementTable.ts`), and only its charges go to the server once the person has
// checked the columns. An old `.xls` is not read: the person is asked for a modern Excel or a CSV.
import { type ApiError, useCommand } from '@erplora/ui/sdk';
import { toastError, toastSuccess, toastWarning } from '@erplora/ui/shell';
import { computed, ref, shallowRef } from 'vue';

import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { readTableFile } from '../../../../base/frontend/lib/table-file';
import {
  chargesOf,
  readStatement,
  type Statement,
  type StatementField,
  type StatementMapping,
  summaryOf,
} from '../lib/statementTable';

const OLD_EXCEL = /\.xls$/i;

type Translate = (key: string, values?: Record<string, unknown>) => string;

/** The statement of `file`, or null once the person has been told why it cannot be read. */
async function statementOf(file: File, t: Translate): Promise<Statement | null> {
  if (OLD_EXCEL.test(file.name)) {
    toastError(t('expense.bank.import.oldExcel'));
    return null;
  }
  try {
    return readStatement(await readTableFile(file));
  } catch {
    toastError(t('expense.bank.import.unreadable'));
    return null;
  }
}

function announce(t: Translate, added: number, already: number): void {
  if (!added) {
    toastWarning(t('expense.bank.import.allThere'));
    return;
  }
  const message = t('expense.bank.import.added', { n: added });
  toastSuccess(already ? `${message}; ${t('expense.bank.import.already', { n: already })}.` : `${message}.`);
}

function withColumn(mapping: StatementMapping, field: StatementField, column: number | undefined): StatementMapping {
  const next = { ...mapping };
  if (column === undefined) delete next[field];
  else next[field] = column;
  return next;
}

function withDetails(mapping: StatementMapping, columns: number[]): StatementMapping {
  const next = { ...mapping };
  if (columns.length) next.details = columns;
  else delete next.details;
  return next;
}

export function useStatementImport() {
  const { t } = useBaseI18n();
  const command = useCommand('expense.statement.import');
  const opened = ref(false);
  const name = ref('');
  const statement = shallowRef<Statement>({ headers: [], rows: [], mapping: {} });
  const mapping = ref<StatementMapping>({});
  const charges = computed(() => chargesOf(statement.value.rows, mapping.value));

  async function open(file: File): Promise<void> {
    const read = await statementOf(file, t);
    if (!read) return;
    statement.value = read;
    name.value = file.name;
    mapping.value = { ...read.mapping };
    command.error.value = null;
    opened.value = true;
  }


  async function submit(): Promise<void> {
    if (!charges.value.length) return;
    try {
      const answer = await command.run({ name: name.value, rows: charges.value });
      opened.value = false;
      announce(t, answer.added, answer.already);
    } catch {
      // The dialog keeps the refusal on top (`error`).
    }
  }

  return {
    opened: computed(() => opened.value),
    headers: computed(() => statement.value.headers),
    mapping: computed(() => mapping.value),
    summary: computed(() => summaryOf(charges.value)),
    pending: command.pending,
    error: computed<ApiError | null>(() => command.error.value),
    open,
    choose: (field: StatementField, column: number | undefined) => { mapping.value = withColumn(mapping.value, field, column); },
    chooseDetails: (columns: number[]) => { mapping.value = withDetails(mapping.value, columns); },
    submit,
    close: () => { opened.value = false; },
  };
}
