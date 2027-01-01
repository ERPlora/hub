// What the person does with a scheduled email, from its thread or from «Scheduled»: its notice once scheduled (when it
// leaves, on the business clock, with «Undo»), «Send now» and «Retry», «Change the time», «Cancel the send» and «Take the
// draft» of one without its author. Each says how it went with a notice; what is on its way is kept per email, so one
// row's answer never lands on another.
import { type ApiError, useLiveClient } from '@erplora/ui/sdk';
import { toast, toastError, toastSuccess } from '@erplora/ui/shell';
import { reactive } from 'vue';

import { useLocale, useT } from '../../../../base/frontend/lib/translate';
import { scheduledFor } from '../lib/time';
import type { DraftOut } from '../../../../frontend/generated/operation-types/email_inbox';

/** What names a scheduled email in a request: its id and the version the person sees. */
type Scheduled = Pick<DraftOut, 'id' | 'version'>;

export function useScheduledSend(zone: () => string | undefined) {
  const client = useLiveClient();
  const t = useT();
  const locale = useLocale();
  const going = reactive(new Set<string>());

  const when = (at: string) => t('email_inbox.scheduled.at', scheduledFor(at, { locale: locale.value, timeZone: zone() }));

  async function asking<T>(id: string, job: () => Promise<T>): Promise<T | undefined> {
    going.add(id);
    try {
      return await job();
    } catch (failure) {
      toastError((failure as ApiError).message);
      return undefined;
    } finally {
      going.delete(id);
    }
  }

  async function cancel(one: Scheduled, back: (draft: DraftOut) => void, options: { quiet?: boolean } = {}): Promise<void> {
    const draft = await asking(one.id, () => client.api.call('email_inbox.draft.cancel_send', { id: one.id }));
    if (!draft) return;
    if (!options.quiet) toastSuccess(t('email_inbox.scheduled.cancelled'));
    back(draft);
  }

  /** Scheduled just now: when it leaves, with «Undo», which brings it back as a draft. */
  function announce(out: DraftOut, undone: (draft: DraftOut) => void): void {
    const run = () => void cancel(out, undone, { quiet: true });
    toast({ message: when(out.send_at ?? ''), tone: 'success', action: { label: t('email_inbox.drafts.undo'), run } });
  }

  /** Whether it left. */
  async function sendNow(one: Scheduled): Promise<boolean> {
    const out = await asking(one.id, () => client.api.call('email_inbox.draft.send_now', { id: one.id, version: one.version }));
    if (out?.left) toastSuccess(t('email_inbox.drafts.sent'));
    // No reason: what the person saw is no longer the email there (moved, cancelled or taken elsewhere).
    else if (out) toastError(out.reason || t('email_inbox.scheduled.changed'));
    return !!out?.left;
  }

  async function reschedule(one: Scheduled, at: string): Promise<void> {
    const payload = { id: one.id, version: one.version, send_at: at };
    const moved = await asking(one.id, () => client.api.call('email_inbox.draft.schedule', payload));
    if (moved) toastSuccess(when(moved.send_at ?? at));
  }

  /** One without its author becomes the person's, keeping its state and its time. */
  async function take(one: Pick<DraftOut, 'id'>): Promise<void> {
    await asking(one.id, () => client.api.call('email_inbox.draft.take', { id: one.id }));
  }

  return { announce, sendNow, reschedule, cancel, take, busy: (id: string) => going.has(id), when };
}
