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

export function useQuoteSheetActions(draft: QuoteDraft, quote: Readonly<Ref<QuoteOut | null | undefined>>) {
  const t = useT();
  const router = useRouter();
  const client = useLiveClient();
  const { confirm } = useConfirm();
  const create = useCommand('invoice.quote.create');
  const update = useCommand('invoice.quote.update');
  const markSentCommand = useCommand('invoice.quote.mark_sent');
  const accept = useCommand('invoice.quote.accept');
  const reject = useCommand('invoice.quote.reject');
  const problems = shallowRef<Record<string, string>>({});
  const failure = shallowRef<SheetFailure | null>(null);
  const busy = shallowRef(false);

  function refused(error: unknown, fallback: string): void {
    const said = refusal(error, fallback);
    failure.value = { message: said?.message ?? fallback, retry: true };
    problems.value = placed(said?.fields ?? {}, draft);
  }

  async function run(doc: QuoteOut | null | undefined, body: NonNullable<ReturnType<QuoteDraft['payload']>>): Promise<QuoteOut> {
    return doc ? update.run({ quote_id: doc.id, ...body }) : create.run(body);
  }

  /** The quote as saved, or `null` when nothing was sent or the server refused it (then the sheet says why). */
  async function save(): Promise<QuoteOut | null> {
    if (busy.value) return null;
    const doc = quote.value;
    failure.value = null;
    problems.value = draft.problems();
    if (Object.keys(problems.value).length) {
      failure.value = { message: t('invoice.sheet.problems.fix'), retry: false };
      return null;
    }
    const body = draft.payload(!!doc);
    if (!body) {
      failure.value = { message: draft.lines.refused.value ?? t('invoice.sheet.saveFailed'), retry: false };
      return null;
    }
    busy.value = true;
    try {
      const saved = await run(doc, body);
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

  async function markSent(): Promise<void> {
    const doc = quote.value;
    if (!doc || !(await saved())) return;
    try {
      await markSentCommand.run({ quote_id: doc.id });
      toastSuccess(t('invoice.sheet.sent', { number: doc.number }));
    } catch (error) {
      refused(error, t('invoice.quotes.answer.failed'));
    }
  }

  async function answer(kind: 'accepted' | 'rejected'): Promise<void> {
    const doc = quote.value;
    if (!doc) return;
    const yes = await confirm({
      title: t(`invoice.quotes.answer.${kind}.title`, { number: doc.number }),
      message: t('invoice.quotes.answer.message'),
      confirmLabel: t(`invoice.quotes.answer.${kind}.button`),
      cancelLabel: t('invoice.cancel'),
      confirmIcon: kind === 'accepted' ? 'ion:checkmark-circle-outline' : 'ion:close-circle-outline',
      tone: kind === 'accepted' ? 'primary' : 'danger',
    });
    if (!yes || !(await saved())) return;
    try {
      await (kind === 'accepted' ? accept : reject).run({ quote_id: doc.id });
      toastSuccess(t(`invoice.quotes.answer.${kind}.done`, { number: doc.number }));
    } catch (error) {
      refused(error, t('invoice.quotes.answer.failed'));
    }
  }

  async function pdf(): Promise<void> {
    const doc = quote.value;
    if (!doc || busy.value || !(await saved())) return;
    busy.value = true;
    try {
      const file = downloadable(await client.api.call('invoice.quote.pdf', { quote_id: doc.id }));
      await saveFile(file.filename, file.blob, t);
    } catch (error) {
      const reason = error instanceof ApiError || error instanceof Error ? error.message : String(error);
      toastError(t('invoice.detail.pdf.failed', { reason }));
    } finally {
      busy.value = false;
    }
  }

  return { problems, failure, busy, save, saved, markSent, answer, pdf };
}
