// «Issue invoice» on the sheet of a manual invoice (INVOICE-F03, F38). It first says what the invoice cannot go without,
// each where it is written; then `invoice.invoice.create` issues it (or `by`, the conversion of the quote the sheet was
// written from: INVOICE-F35), «Invoice <number> issued» is said and the invoice's page opens. What the server refuses stays on the sheet with what was written: each refused field says it under itself
// until it changes, and a notice that only points at fields goes once anything changes (`useRefusal`, the rule of the
// market's forms). A server that could not take it offers Retry.
import { useRefusal } from '@erplora/ui/components';
import { useCommand } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { computed, shallowRef, watch } from 'vue';
import { useRouter } from 'vue-router';

import { refusal } from '../lib/refusal';
import { placed, type SheetFailure } from '../lib/sheetProblems';
import type { InvoiceCreateIn } from '../operations/invoices';
import type { InvoiceDraft } from './useInvoiceDraft';
import { useT } from './useT';

/** What is written where `key` is said: a refusal of it goes once this changes. */
function writtenAt(draft: InvoiceDraft, key: string): unknown {
  if (key.startsWith('row-')) return draft.lines.lines.value.find((line) => `row-${line.uid}` === key);
  if (key.startsWith('block-')) return draft.blocks.value.find((block) => `block-${block.uid}` === key);
  const { terms } = draft;
  const recipient = terms.recipient.value;
  const fields: Record<string, () => unknown> = {
    lines: () => draft.lines.lines.value.map((line) => line.kind),
    customer_name: () => recipient.name,
    customer_tax_id: () => [recipient.taxId, recipient.country, recipient.idType],
    customer_address: () => recipient.address,
    customer_country: () => recipient.country,
    customer_id_type: () => [recipient.idType, recipient.country],
    issue_date: () => terms.issueDate.value,
    due_date: () => terms.dueDate.value,
    payment_method: () => terms.paymentMethod.value,
    payment_iban: () => terms.paymentIban.value,
    withholding_rate: () => terms.withholding.value,
    series_code: () => terms.seriesCode.value,
    customer_contact: () => draft.contact.value,
    notes: () => draft.notes.value,
  };
  return fields[key]?.();
}

/** Everything written on the sheet, to tell that something changed. */
const everything = (draft: InvoiceDraft): string =>
  JSON.stringify([draft.terms.written(), draft.contact.value, draft.noteShown.value, draft.notes.value, draft.blocks.value, draft.lines.lines.value]);

/** What stopped the last try, on the sheet until it has done its job: each refused field until what is written there
 *  changes, a notice that only points at fields until anything changes, any other until the next try. */
function useStop(draft: InvoiceDraft) {
  const failure = shallowRef<SheetFailure | null>(null);
  const refused = shallowRef<Record<string, string>>({});
  const said = useRefusal(() => (failure.value ? { message: failure.value.message, fields: refused.value } : null));
  /** What was written where each refusal is said, when it was said. */
  let atRefusal = new Map<string, string>();

  function stop(message: string, fields: Record<string, string>, retry = false): void {
    failure.value = { message, retry };
    refused.value = fields;
    atRefusal = new Map(Object.keys(fields).map((key) => [key, JSON.stringify(writtenAt(draft, key))]));
    said.sayItAllAgain();
  }

  watch(
    () => everything(draft),
    () => {
      if (!failure.value) return;
      said.changed();
      for (const [key, before] of atRefusal) if (JSON.stringify(writtenAt(draft, key)) !== before) said.changed(key);
    },
  );

  return {
    stop,
    clear: () => (failure.value = null),
    /** Why it was not issued, while it still has something to say. */
    failure: computed(() => (said.showsError.value ? failure.value : null)),
    /** What each refused field still says, by `row-<uid>`, `block-<uid>`, `lines` and the command's fields. */
    problems: said.fieldErrors,
  };
}

/** Issues the sheet's invoice (`body`) another way than by hand, and says which invoice it made. */
export type IssueBy = (body: InvoiceCreateIn) => Promise<{ id: string; number: string }>;

export function useInvoiceIssue(draft: InvoiceDraft, by?: IssueBy) {
  const t = useT();
  const router = useRouter();
  const command = useCommand('invoice.invoice.create');
  const { stop, clear, failure, problems } = useStop(draft);
  const busy = shallowRef(false);
  const issued = shallowRef(false);

  async function send(): Promise<void> {
    const body = draft.payload();
    if (!body) return stop(draft.lines.refused.value ?? t('invoice.create.failed'), {});
    busy.value = true;
    try {
      const invoice = await (by ? by(body) : command.run(body));
      issued.value = true;
      clear();
      toastSuccess(t('invoice.create.done', { number: invoice.number }));
      void router.replace(`/invoice/invoices/${invoice.id}`);
    } catch (error) {
      const fallback = t('invoice.create.failed');
      const answer = refusal(error, fallback);
      const retry = !answer?.status || answer.status >= 500;
      stop(answer?.message ?? fallback, placed(answer?.fields ?? {}, { lines: draft.lines.lines.value, blocks: draft.blocks.value }), retry);
    } finally {
      busy.value = false;
    }
  }

  async function run(): Promise<void> {
    if (busy.value || issued.value) return;
    const missing = draft.problems();
    if (Object.keys(missing).length) return stop(t('invoice.sheet.problems.fixInvoice'), missing);
    await send();
  }

  return { run, busy, issued, failure, problems };
}
