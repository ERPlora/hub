// A bank statement in PDF or a photo: uploaded whole, it is read apart (the worker asks the assistant), so the page
// follows the statements it uploaded and says, once each is read, how many charges it had and of which days, or why it
// could not be read, for the person to see whether one is missing.
import { useCommand } from '@erplora/ui/sdk';
import { toastError, toastInfo, toastSuccess, toastWarning } from '@erplora/ui/shell';
import { type Ref, watch } from 'vue';

import { bytesToBase64 } from '../../../../base/frontend/lib/data';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';
import { formatDate } from '../../../invoice/frontend/lib/format';
import type { BankStatement } from '../operations/bank';

export function useStatementUpload(statements: Ref<readonly BankStatement[]>) {
  const { t, locale } = useBaseI18n();
  const command = useCommand('expense.statement.upload');
  const waiting = new Set<string>();

  function summary(statement: BankStatement): string {
    const from = formatDate(statement.period_from, locale.value);
    const to = formatDate(statement.period_to, locale.value);
    return t('expense.bank.import.summary', { n: statement.charges_read, from, to });
  }

  function said(statement: BankStatement): void {
    if (statement.status === 'read') {
      toastSuccess(t('expense.bank.statementRead', { name: statement.file_name, summary: summary(statement) }));
      return;
    }
    const reason = t(`expense.bank.failures.${statement.reading_failure || 'unreadable'}`);
    toastError(t('expense.bank.statementNotRead', { name: statement.file_name, reason }));
  }

  watch(statements, (rows) => {
    for (const statement of rows) {
      if (!waiting.has(statement.id) || statement.status === 'reading') continue;
      waiting.delete(statement.id);
      said(statement);
    }
  });

  async function upload(file: File): Promise<boolean> {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const answer = await command.run({ name: file.name, content_base64: bytesToBase64(bytes) });
      if (answer.existing) {
        toastWarning(t('expense.bank.statementExisting'));
        return true;
      }
      waiting.add(answer.statement.id);
      toastInfo(t('expense.bank.statementUploaded'));
      return true;
    } catch (failure) {
      toastError(failure instanceof Error ? failure.message : String(failure));
      return false;
    }
  }

  return { upload, pending: command.pending };
}
