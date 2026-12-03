// What the quote's sheet does (INVOICE-F36, F37, F30, F33): «Save» makes the quote or changes it, after checking what
// cannot be sent yet; what the server refuses stays on the sheet with Retry, each refused field under its row or block.
// «Mark as sent» passes a draft to pending; «Mark as accepted» and «Mark as rejected» ask first; «Download PDF» prints it.
// Each of these saves what was written first, so the quote they act on is the one on the sheet.
import { useConfirm } from '@erplora/ui/components';
import { ApiError, useCommand, useLiveClient } from '@erplora/ui/sdk';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { type Ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { saveFile } from '../../../../base/frontend/lib/download';
import { downloadable } from '../lib/files';
import { refusal } from '../lib/refusal';
import type { QuoteOut } from '../operations/quotes';
import type { QuoteDraft } from './useQuoteDraft';
import { useT } from './useT';

export interface SheetFailure {
  message: string;
  /** The server could not take it: pressing again may work. */
  retry: boolean;
}

/** Each refused field of the command under where the sheet says it: a row's or a block's by its place in the body. */
function placed(fields: Readonly<Record<string, string>>, draft: QuoteDraft): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, message] of Object.entries(fields)) {
    const [list, index] = key.split('.');
    if (list === 'lines') out[`row-${draft.lines.lines.value[Number(index)]?.uid}`] = message;
    else if (list === 'blocks') out[`block-${draft.blocks.value[Number(index)]?.uid}`] = message;
    else out[list] = message;
  }
  return out;
}

/** «Save» and what a refusal leaves on the sheet. */
function useSheetSave(draft: QuoteDraft, quote: Readonly<Ref<QuoteOut | null | undefined>>) {
  const t = useT();
  const router = useRouter();
  const create = useCommand('invoice.quote.create');
  const update = useCommand('invoice.quote.update');
  const problems = shallowRef<Record<string, string>>({});
  const failure = shallowRef<SheetFailure | null>(null);
  const busy = shallowRef(false);

  /** What the server said, on the sheet; `retry` offers to save again, which only helps a refused save. */
  function refused(error: unknown, fallback: string, retry = true): void {
    const said = refusal(error, fallback);
    failure.value = { message: said?.message ?? fallback, retry };
    problems.value = placed(said?.fields ?? {}, draft);
  }

  /** The body to send, or `null` after saying on the sheet what cannot be sent yet. */
  function ready(change: boolean): NonNullable<ReturnType<QuoteDraft['payload']>> | null {
    failure.value = null;
    problems.value = draft.problems();
    if (Object.keys(problems.value).length) {
      failure.value = { message: t('invoice.sheet.problems.fix'), retry: false };
      return null;
    }
    const body = draft.payload(change);
    if (!body) failure.value = { message: draft.lines.refused.value ?? t('invoice.sheet.saveFailed'), retry: false };
    return body;
  }

  /** The quote as saved, or `null` when nothing was sent or the server refused it (then the sheet says why). */
  async function save(): Promise<QuoteOut | null> {
    const doc = quote.value;
    const body = busy.value ? null : ready(!!doc);
    if (!body) return null;
    busy.value = true;
    try {
      const saved = doc ? await update.run({ quote_id: doc.id, ...body }) : await create.run(body);
      draft.load(saved);
      toastSuccess(t(doc ? 'invoice.quotes.form.saved' : 'invoice.quotes.form.created', { number: saved.number }));
      if (!doc) void router.replace(`/invoice/quotes/${saved.id}`);
      return saved;
    } catch (error) {
      refused(error, t('invoice.sheet.saveFailed'));
      return null;
    } finally {
      busy.value = false;
    }
  }

  /** What was written, saved; `false` when it could not be. */
  const saved = async (): Promise<boolean> => !draft.dirty.value || (await save()) !== null;

  return { problems, failure, busy, save, saved, refused };
}

/** «Download PDF»: what was written is saved first, so the PDF prints the sheet. */
function useSheetPdf(quote: Readonly<Ref<QuoteOut | null | undefined>>, sheet: { busy: Ref<boolean>; saved: () => Promise<boolean> }) {
  const t = useT();
  const client = useLiveClient();
  const { busy, saved } = sheet;
  /** The PDF is being made: its button says «Preparing…». */
  const preparing = shallowRef(false);

  async function pdf(): Promise<void> {
    const doc = quote.value;
    if (!doc || busy.value || !(await saved())) return;
    busy.value = preparing.value = true;
    try {
      const file = downloadable(await client.api.call('invoice.quote.pdf', { quote_id: doc.id }));
      await saveFile(file.filename, file.blob, t);
    } catch (error) {
      const reason = error instanceof ApiError || error instanceof Error ? error.message : String(error);
      toastError(t('invoice.detail.pdf.failed', { reason }));
    } finally {
      busy.value = preparing.value = false;
    }
  }

  return { pdf, preparing };
}

export function useQuoteSheetActions(draft: QuoteDraft, quote: Readonly<Ref<QuoteOut | null | undefined>>) {
  const t = useT();
  const { confirm } = useConfirm();
  const markSentCommand = useCommand('invoice.quote.mark_sent');
  const accept = useCommand('invoice.quote.accept');
  const reject = useCommand('invoice.quote.reject');
  const sheet = useSheetSave(draft, quote);
  const { busy, saved, refused } = sheet;
  const { pdf, preparing } = useSheetPdf(quote, sheet);

  async function markSent(): Promise<void> {
    const doc = quote.value;
    if (!doc || !(await saved())) return;
    try {
      await markSentCommand.run({ quote_id: doc.id });
      toastSuccess(t('invoice.sheet.sent', { number: doc.number }));
    } catch (error) {
      refused(error, t('invoice.quotes.answer.failed'), false);
    }
  }

  const asked = (kind: 'accepted' | 'rejected', number: string) =>
    confirm({
      title: t(`invoice.quotes.answer.${kind}.title`, { number }),
      message: t('invoice.quotes.answer.message'),
      confirmLabel: t(`invoice.quotes.answer.${kind}.button`),
      cancelLabel: t('invoice.cancel'),
      confirmIcon: kind === 'accepted' ? 'ion:checkmark-circle-outline' : 'ion:close-circle-outline',
      tone: kind === 'accepted' ? 'primary' : 'danger',
    });

  async function answer(kind: 'accepted' | 'rejected'): Promise<void> {
    const doc = quote.value;
    if (!doc || !(await asked(kind, doc.number)) || !(await saved())) return;
    try {
      await (kind === 'accepted' ? accept : reject).run({ quote_id: doc.id });
      toastSuccess(t(`invoice.quotes.answer.${kind}.done`, { number: doc.number }));
    } catch (error) {
      refused(error, t('invoice.quotes.answer.failed'), false);
    }
  }

  return { problems: sheet.problems, failure: sheet.failure, busy, preparing, save: sheet.save, saved, markSent, answer, pdf };
}
