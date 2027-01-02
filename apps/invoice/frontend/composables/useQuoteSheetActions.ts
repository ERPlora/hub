// What the quote's sheet does (INVOICE-F36, F37, F30, F33): «Save» makes the quote or changes it, after checking what
// cannot be sent yet; what the server refuses stays on the sheet with Retry, each refused field under its row or block,
// and each goes once what is written there changes (`useSheetStop`); what is written while the server answers stays, not
// saved yet, also on the page a new quote moves to. «Mark as sent» passes a draft to pending; «Mark as
// accepted» and «Mark as rejected» ask first; «Download PDF» prints it. Each of these saves what was written first, so the
// quote they act on is the one on the sheet. A new quote whose answer never came may be saved: the sheet says so, and Retry
// is the same attempt, which the server answers with the quote it had saved.
import { useConfirm } from '@erplora/ui/components';
import { useCommand, useLiveClient } from '@erplora/ui/sdk';
import { toastSuccess } from '@erplora/ui/shell';
import { computed, type Ref, shallowRef } from 'vue';
import { useRouter } from 'vue-router';

import { attemptAt } from '../../../../base/frontend/lib/attempt';
import { useFileDownload } from '../../../../base/frontend/lib/server-file';
import { refusal } from '../lib/refusal';
import { leaveSavedQuote } from '../lib/savedQuote';
import { refusedOnSheet } from '../lib/sheetProblems';
import type { QuoteCreateIn, QuoteOut } from '../../../../frontend/generated/operation-types/invoice';
import type { QuoteDraft } from './useQuoteDraft';
import { useSheetStop } from './useSheetStop';
import { useT } from './useT';
import type { Written } from './useWritten';

/** Where the quote's sheet says each reason, and what is written there. */
const writingOf = (draft: QuoteDraft) => ({
  lines: () => draft.lines.lines.value,
  blocks: () => draft.blocks.value,
  fields: {
    customer_name: () => draft.customerName.value,
    customer_id: () => draft.card.value?.customer_id,
    customer_contact: () => draft.contact.value,
    date: () => draft.date.value,
    valid_until: () => draft.validUntil.value,
    notes: () => draft.notes.value,
    template_id: () => draft.templateId.value,
  },
  everything: () => [
    draft.card.value?.customer_id,
    draft.customerName.value,
    draft.contact.value,
    draft.date.value,
    draft.validUntil.value,
    draft.texts.written(),
    draft.lines.lines.value,
  ],
});

/** Puts `saved` on the sheet with what was written since `sent`, and tells what the person has written from `sent` on:
 *  only that goes to the page of a new quote, where what the server gave back already is. */
function keepWritten(draft: QuoteDraft, saved: QuoteOut, sent: Written): () => Written {
  const typed = draft.writtenSince(sent);
  draft.load(saved, typed);
  const kept = draft.written();
  return () => draft.writtenSince(kept).map((part, index) => part ?? typed[index]);
}

/** Sends the sheet: a change of its quote, or a new one with the key of its attempt. */
function useQuoteSend() {
  const create = useCommand('invoice.quote.create');
  const update = useCommand('invoice.quote.update');
  const attempt = attemptAt('quote');
  /** Whether the new quote was saved is unknown: its answer never came. */
  const unknown = shallowRef(false);

  async function send(doc: QuoteOut | null | undefined, body: QuoteCreateIn): Promise<QuoteOut> {
    if (doc) return update.run({ quote_id: doc.id, ...body });
    const made = await create.run({ ...body, attempt_key: attempt.key() });
    attempt.done();
    return made;
  }

  function failed(doc: QuoteOut | null | undefined, error: unknown): void {
    unknown.value = !doc && attempt.lost(error);
  }

  /** What is sent next is another quote. */
  function another(): void {
    attempt.done();
    unknown.value = false;
  }

  return { send, failed, unknown, another };
}

/** «Save» and what a refusal leaves on the sheet. */
function useSheetSave(draft: QuoteDraft, quote: Readonly<Ref<QuoteOut | null | undefined>>) {
  const t = useT();
  const router = useRouter();
  const { send, failed, unknown, another } = useQuoteSend();
  const { stop, clear, failure, problems } = useSheetStop(writingOf(draft));
  const busy = shallowRef(false);
  /** A new quote was made and moves to its own page, with what is written. */
  const moving = shallowRef(false);
  const unsaved = computed(() => draft.dirty.value && !moving.value);
  const heading = computed(() => t(unknown.value ? 'invoice.sheet.unknown' : 'invoice.sheet.saveFailed'));

  /** What the server said, on the sheet; `retry` offers to save again, which only helps a refused save. */
  function refused(error: unknown, fallback: string, retry = true): void {
    stop(...refusedOnSheet(refusal(error, fallback), fallback, { lines: draft.lines.lines.value, blocks: draft.blocks.value }), retry);
  }

  /** The body to send, or `null` after saying on the sheet what cannot be sent yet. */
  function ready(change: boolean): NonNullable<ReturnType<QuoteDraft['payload']>> | null {
    clear();
    const missing = draft.problems();
    if (Object.keys(missing).length) {
      stop(t('invoice.sheet.problems.fix'), missing);
      return null;
    }
    const body = draft.payload(change);
    if (!body) stop(draft.lines.refused.value ?? t('invoice.sheet.saveFailed'), {});
    return body;
  }

  /** The quote as saved, or `null` when nothing was sent (also while its rates are on their way) or the server refused it (then the sheet says why). */
  async function save(): Promise<QuoteOut | null> {
    const doc = quote.value;
    const body = busy.value || draft.lines.pending.value ? null : ready(!!doc);
    if (!body) return null;
    busy.value = true;
    const sent = draft.written();
    try {
      const saved = await send(doc, body);
      const written = keepWritten(draft, saved, sent);
      toastSuccess(t(doc ? 'invoice.quotes.form.saved' : 'invoice.quotes.form.created', { number: saved.number }));
      if (!doc) {
        moving.value = true;
        leaveSavedQuote({ quote: saved, written });
        void router.replace(`/invoice/quotes/${saved.id}`);
      }
      return saved;
    } catch (error) {
      failed(doc, error);
      refused(error, t(unknown.value ? 'invoice.sheet.retryIsSafe' : 'invoice.sheet.saveFailed'));
      return null;
    } finally {
      busy.value = false;
    }
  }

  return { problems, failure, heading, busy, unsaved, save, refused, another, clear };
}

/** What the sheet says, saved; `false` when it could not be. One that can no longer change is as it was saved. */
function savedFirst(draft: QuoteDraft, save: () => Promise<QuoteOut | null>, editable: () => boolean): () => Promise<boolean> {
  return async () => {
    if (!editable()) return true;
    if (draft.lines.pending.value) await draft.lines.settled();
    return !(draft.dirty.value || draft.taxChanged.value) || (await save()) !== null;
  };
}

/** «Download PDF»: what was written is saved first, so the PDF prints the sheet. */
function useSheetPdf(quote: Readonly<Ref<QuoteOut | null | undefined>>, sheet: { busy: Ref<boolean>; saved: () => Promise<boolean> }) {
  const client = useLiveClient();
  const { busy, saved } = sheet;
  const file = useFileDownload('invoice.detail.pdf.failed');

  async function pdf(): Promise<void> {
    const doc = quote.value;
    if (!doc || busy.value || !(await saved())) return;
    busy.value = true;
    try {
      await file.download(() => client.api.call('invoice.quote.pdf', { quote_id: doc.id }));
    } finally {
      busy.value = false;
    }
  }

  return { pdf, preparing: file.preparing };
}

export function useQuoteSheetActions(draft: QuoteDraft, quote: Readonly<Ref<QuoteOut | null | undefined>>, editable: () => boolean) {
  const t = useT();
  const { confirm } = useConfirm();
  const markSentCommand = useCommand('invoice.quote.mark_sent');
  const accept = useCommand('invoice.quote.accept');
  const reject = useCommand('invoice.quote.reject');
  const sheet = useSheetSave(draft, quote);
  const { busy, refused } = sheet;
  const saved = savedFirst(draft, sheet.save, editable);
  const { pdf, preparing } = useSheetPdf(quote, { busy, saved });

  /** The sheet starts again: nothing of the last try is left on it. */
  function forget(): void {
    sheet.another();
    sheet.clear();
  }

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

  return { problems: sheet.problems, failure: sheet.failure, heading: sheet.heading, busy, unsaved: sheet.unsaved, preparing, save: sheet.save, saved, forget, markSent, answer, pdf };
}
