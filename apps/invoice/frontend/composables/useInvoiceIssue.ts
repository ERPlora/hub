// «Issue invoice» on the sheet of a manual invoice (INVOICE-F03, F38). It first says what the invoice cannot go without,
// each where it is written; then `invoice.invoice.create` issues it (or `by`, the conversion of the quote the sheet was
// written from: INVOICE-F35), «Invoice <number> issued» is said and the invoice's page opens. What it cannot go without
// and what the server refuses stay on the sheet with what was written until they have done their job (`useSheetStop`).
// An answer that never came leaves unknown whether the invoice was issued: it says so and offers Retry, which carries the
// key of the same attempt, so the server answers with the invoice it had issued. The key changes only once the server
// says that it already issued an invoice with other content.
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { attemptAt } from '../../../../base/frontend/lib/attempt';

import { refusal } from '../lib/refusal';
import { refusedOnSheet } from '../lib/sheetProblems';
import type { InvoiceCreateIn } from '../../../../frontend/generated/operation-types/invoice';
import type { InvoiceDraft } from './useInvoiceDraft';
import { useSheetStop } from './useSheetStop';
import { useT } from './useT';

/** Where the invoice's sheet says each reason, and what is written there. */
function writingOf(draft: InvoiceDraft) {
  const { terms } = draft;
  const recipient = () => terms.recipient.value;
  return {
    lines: () => draft.lines.lines.value,
    blocks: () => draft.blocks.value,
    fields: {
      customer_name: () => recipient().name,
      customer_tax_id: () => [recipient().taxId, recipient().country, recipient().idType],
      customer_address: () => recipient().address,
      customer_country: () => recipient().country,
      customer_id_type: () => [recipient().idType, recipient().country],
      issue_date: () => terms.issueDate.value,
      due_date: () => terms.dueDate.value,
      payment_method: () => terms.paymentMethod.value,
      payment_iban: () => terms.paymentIban.value,
      withholding_rate: () => terms.withholding.value,
      series_code: () => terms.seriesCode.value,
      customer_contact: () => draft.contact.value,
      notes: () => draft.notes.value,
    },
    everything: () => [terms.written(), draft.contact.value, draft.noteShown.value, draft.notes.value, draft.blocks.value, draft.lines.lines.value],
  };
}

/** Issues the sheet's invoice (`body`) another way than by hand, and says which invoice it made. */
export type IssueBy = (body: InvoiceCreateIn) => Promise<{ id: string; number: string }>;

export function useInvoiceIssue(draft: InvoiceDraft, by?: IssueBy) {
  const t = useT();
  const router = useRouter();
  const command = useCommand('invoice.invoice.create');
  const { stop, clear, failure, problems } = useSheetStop(writingOf(draft));
  const busy = shallowRef(false);
  const issued = shallowRef(false);
  const attempt = attemptAt('invoice');

  async function send(): Promise<void> {
    const written = draft.payload();
    if (!written) return stop(draft.lines.refused.value ?? t('invoice.create.failed'), {});
    const body = { ...written, attempt_key: attempt.key() };
    busy.value = true;
    try {
      const invoice = await (by ? by(body) : command.run(body));
      issued.value = true;
      clear();
      toastSuccess(t('invoice.create.done', { number: invoice.number }));
      void router.replace(`/invoice/invoices/${invoice.id}`);
    } catch (error) {
      const lost = attempt.lost(error);
      const fallback = t(lost ? 'invoice.create.retryIsSafe' : 'invoice.create.failed');
      const answer = refusal(error, fallback);
      stop(...refusedOnSheet(answer, fallback, { lines: draft.lines.lines.value, blocks: draft.blocks.value }), lost);
    } finally {
      busy.value = false;
    }
  }

  async function run(): Promise<void> {
    if (busy.value || issued.value || draft.lines.pending.value) return;
    const missing = draft.problems();
    if (Object.keys(missing).length) return stop(t('invoice.sheet.problems.fixInvoice'), missing);
    await send();
  }

  /** The sheet starts again: what is issued next is another invoice. */
  function forget(): void {
    attempt.done();
    clear();
  }

  return { run, busy, issued, failure, problems, forget };
}
