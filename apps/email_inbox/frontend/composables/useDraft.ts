// What a composer writes, kept as a draft in the Hub: saved a while after the person stops, from the version it starts
// from, so a save based on an older one is refused and said, never written over. A reply follows its conversation's
// draft live: the person's own is taken from another device while nothing is unsaved here, and somebody else's is read
// (with whether they are typing) until it is taken. A new email is read back once by its id.
import type { InboxDraftState } from '@erplora/ui/components';
import { type ApiError, type LiveClient, useLive, useLiveClient } from '@erplora/ui/sdk';
import { computed, type ComputedRef, onBeforeUnmount, type Ref, ref, shallowRef, watch } from 'vue';

import { blank, type DraftForm, formOf, sameForm, saveFields, startingForm } from '../lib/draftForm';
import type { DraftOut, DraftSentOut, Recipient } from '../operations/drafts';
import { type DraftFiles, useDraftFiles } from './useDraftFiles';
import { type DraftSaver, useDraftSaver } from './useDraftSaver';

/** A reply in a conversation, or a new email from an account (one already saved, by its id). */
export type DraftTarget = { conversationId: string } | { accountId: () => string; draftId: string | null };

/** How long after its last save somebody else's draft says they are typing. */
const TYPING_MS = 2 * 60 * 1000;
/** Refusals of a save that mean the draft here is not the one kept: said, with «Load the latest». */
const NOT_THE_ONE_KEPT = new Set(['email_inbox.draft_changed', 'email_inbox.draft_not_yours', 'email_inbox.draft_gone']);

/** The draft as the Hub has it: the conversation's (live), or a new email's, read once. */
function useKept(target: DraftTarget) {
  const replyTo = shallowRef<Recipient[]>([]);
  /** Whom a reply goes to is not shown to whoever may not see the customers' addresses. */
  const replyHidden = ref(false);
  const server = shallowRef<DraftOut | null>(null);
  const loadError = ref('');
  if ('conversationId' in target) {
    const live = useLive('email_inbox.draft.for_conversation', { conversation_id: target.conversationId });
    watch(live.data, (now) => {
      if (!now) return;
      replyHidden.value = now.reply_to === null;
      replyTo.value = now.reply_to ?? [];
      server.value = now.draft;
    });
    return { replyTo, replyHidden, server, loadError, reload: async () => undefined };
  }
  const client = useLiveClient();
  const draftId = target.draftId;
  async function reload(): Promise<void> {
    if (!draftId) return;
    try {
      server.value = await client.api.call('email_inbox.draft.get', { id: draftId });
    } catch (error) {
      loadError.value = (error as ApiError).message;
    }
  }
  void reload();
  return { replyTo, replyHidden, server, loadError, reload };
}

/** A clock for «is typing», moving every 15 seconds while the page is open. */
function useMinuteClock(): Ref<number> {
  const now = ref(Date.now());
  const ticking = setInterval(() => (now.value = Date.now()), 15_000);
  onBeforeUnmount(() => clearInterval(ticking));
  return now;
}

interface Draft {
  client: LiveClient;
  target: DraftTarget;
  read: ReturnType<typeof useKept>;
  file: DraftFiles;
  start: ComputedRef<DraftForm>;
  form: Ref<DraftForm>;
  /** The person's own draft as the Hub last kept it; `null` while there is none. */
  base: Ref<DraftOut | null>;
  /** What the form and the kept files were when last kept or shown: anything else is unsaved. */
  snapshot: Ref<{ form: DraftForm; kept: string }>;
  dirty: ComputedRef<boolean>;
  other: ComputedRef<DraftOut | null>;
  state: Ref<InboxDraftState | undefined>;
  savedAt: Ref<string | null>;
  conflict: Ref<string>;
  saveError: Ref<string>;
  /** Its addresses are not shown here: a save leaves them as they are unless some are written. */
  hidden: Ref<boolean>;
  key: { value: string };
  onSaved?: (saved: DraftOut) => void;
}

const keptIds = (d: Draft) => d.file.kept.value.map((one) => one.id).join();

function draftOf(target: DraftTarget, onSaved?: (saved: DraftOut) => void): Draft {
  const read = useKept(target);
  const file = useDraftFiles();
  const form = ref<DraftForm>(startingForm([]));
  const snapshot = shallowRef({ form: startingForm([]), kept: '' });
  const d: Draft = {
    client: useLiveClient(),
    target,
    read,
    file,
    start: computed(() => startingForm(read.replyTo.value)),
    form,
    base: shallowRef<DraftOut | null>(null),
    snapshot,
    dirty: computed(() => file.added.value.length > 0 || !sameForm(form.value, snapshot.value.form) || keptIds(d) !== snapshot.value.kept),
    other: computed(() => (read.server.value && !read.server.value.mine ? read.server.value : null)),
    state: ref<InboxDraftState | undefined>(undefined),
    savedAt: ref<string | null>(null),
    conflict: ref(''),
    saveError: ref(''),
    hidden: ref(false),
    key: { value: crypto.randomUUID() },
    onSaved,
  };
  return d;
}

/** Show ``draft`` (or the start) as kept: nothing is unsaved after it. */
function adopt(d: Draft, draft: DraftOut | null): void {
  const own = draft?.mine ? draft : null;
  d.base.value = own;
  d.form.value = draft ? formOf(draft) : startingForm(d.read.replyTo.value);
  d.file.kept.value = draft?.attachments ?? [];
  d.file.added.value = [];
  d.snapshot.value = { form: formOf(d.form.value), kept: keptIds(d) };
  if (own) d.key.value = own.send_key;
  d.savedAt.value = own?.saved_at ?? null;
  d.state.value = own ? 'saved' : undefined;
  d.conflict.value = '';
  d.hidden.value = draft ? draft.to === null : d.read.replyHidden.value;
}

function startAgain(d: Draft): void {
  d.key.value = crypto.randomUUID();
  adopt(d, null);
}

/** What the Hub says of the draft, shown unless something is unsaved here. */
function follow(d: Draft): void {
  watch(d.read.server, (server) => {
    if (d.dirty.value) return;
    if (server && server.id === d.base.value?.id && server.version === d.base.value?.version) return;
    if (!server && d.base.value) d.key.value = crypto.randomUUID();
    adopt(d, server);
  });
  watch(d.start, (start) => {
    if (d.base.value || d.other.value) return;
    if (!d.dirty.value) adopt(d, null);
    else if (d.form.value.to.length === 0 && d.snapshot.value.form.to.length === 0) {
      // Typed before it was known whom a reply goes to: it goes there, and the rest stays as typed.
      d.form.value = { ...d.form.value, to: formOf(start).to };
      d.snapshot.value = { ...d.snapshot.value, form: { ...d.snapshot.value.form, to: formOf(start).to } };
    }
  });
}

function refused(d: Draft, failure: ApiError): void {
  d.state.value = 'failed';
  d.saveError.value = failure.message;
  if (NOT_THE_ONE_KEPT.has(failure.code)) d.conflict.value = failure.message;
}

/** What a save answered: the draft as kept; files picked meanwhile still go with the next one. */
function afterSave(d: Draft, out: DraftOut, sent: { form: DraftForm; picked: readonly File[] }): void {
  d.base.value = out;
  d.key.value = out.send_key;
  d.file.added.value = d.file.added.value.filter((one) => !sent.picked.includes(one));
  d.file.kept.value = out.attachments;
  d.snapshot.value = { form: sent.form, kept: keptIds(d) };
  d.state.value = 'saved';
  d.savedAt.value = out.saved_at;
  d.conflict.value = d.saveError.value = '';
  d.onSaved?.(out);
}

/** Everything written was taken away: the draft kept is thrown away and nothing new is kept. */
async function dropBlank(d: Draft): Promise<boolean> {
  const was = d.base.value;
  d.snapshot.value = { form: formOf(d.form.value), kept: keptIds(d) };
  d.base.value = null;
  d.state.value = undefined;
  d.savedAt.value = null;
  if (!was) return true;
  try {
    await d.client.api.call('email_inbox.draft.discard', { id: was.id });
    d.key.value = crypto.randomUUID();
  } catch (failure) {
    refused(d, failure as ApiError);
  }
  return true;
}

/** What a save says of the form: the addresses it may not show stay as they are while none is written. */
function savedFields(d: Draft) {
  const fields = saveFields(d.form.value);
  if (!d.hidden.value) return fields;
  return { ...fields, to: fields.to.length ? fields.to : null, cc: fields.cc.length ? fields.cc : null };
}

const whereOf = (target: DraftTarget) =>
  'conversationId' in target ? { conversation_id: target.conversationId } : { account_id: target.accountId() };

/** Keep what is written; whether nothing is left unsaved. */
async function keep(d: Draft): Promise<boolean> {
  if (!d.dirty.value || d.other.value) return !d.dirty.value;
  if (blank(d.form.value, d.start.value, d.file.count.value)) return dropBlank(d);
  const sent = { form: formOf(d.form.value), picked: d.file.added.value };
  d.state.value = 'saving';
  try {
    const out = await d.client.api.call('email_inbox.draft.save', {
      send_key: d.key.value,
      ...whereOf(d.target),
      ...savedFields(d),
      kept_files: d.file.kept.value.map((one) => one.id),
      attachments: await d.file.payload(sent.picked),
      version: d.base.value?.version ?? 0,
    });
    afterSave(d, out, sent);
    return !d.dirty.value;
  } catch (failure) {
    refused(d, failure as ApiError);
    return false;
  }
}

/** Send the draft as the person sees it, saved first; `null` with the reason when it does not go. */
async function sendIt(d: Draft, saver: DraftSaver, error: Ref<string>): Promise<DraftSentOut | null> {
  error.value = '';
  try {
    const base = (await saver.flush()) ? d.base.value : null;
    if (!base) {
      error.value = d.conflict.value || d.saveError.value;
      return null;
    }
    const out = await d.client.api.call('email_inbox.draft.send', { id: base.id, version: base.version });
    startAgain(d);
    return out;
  } catch (failure) {
    error.value = (failure as ApiError).message;
    return null;
  }
}

/** Run ``job`` with ``flag`` up; its refusal, if any, is said as the draft's conflict. */
async function busy(d: Draft, flag: Ref<boolean>, job: () => Promise<void>): Promise<void> {
  flag.value = true;
  try {
    await job();
  } catch (failure) {
    d.conflict.value = (failure as ApiError).message;
  } finally {
    flag.value = false;
  }
}

/** Somebody else's draft becomes the person's: shown as theirs now. */
async function takeIt(d: Draft): Promise<void> {
  if (!d.other.value) return;
  const taken = await d.client.api.call('email_inbox.draft.take', { id: d.other.value.id });
  adopt(d, taken);
  d.read.server.value = taken;
}

export function useDraft(target: DraftTarget, onSaved?: (saved: DraftOut) => void) {
  const d = draftOf(target, onSaved);
  follow(d);
  const saver = useDraftSaver(() => keep(d));
  watch([d.form, () => d.file.added.value, () => d.file.kept.value], () => d.dirty.value && !d.other.value && saver.schedule(), { deep: true });
  onBeforeUnmount(() => d.dirty.value && void saver.flush());
  const now = useMinuteClock();
  const error = ref('');
  const sending = ref(false);
  const taking = ref(false);
  return {
    form: d.form,
    files: d.file.files,
    addFiles: d.file.add,
    removeFile: d.file.remove,
    state: d.state,
    savedAt: d.savedAt,
    conflict: d.conflict,
    error,
    loadError: d.read.loadError,
    other: d.other,
    typing: computed(() => !!d.other.value && now.value - Date.parse(d.other.value.saved_at) < TYPING_MS),
    mine: d.base,
    hidden: d.hidden,
    written: computed(() => !blank(d.form.value, d.start.value, d.file.count.value)),
    holding: computed(() => d.dirty.value && d.state.value === 'failed'),
    sending,
    taking,
    flush: () => saver.flush(),
    send: async () => {
      sending.value = true;
      const out = await sendIt(d, saver, error);
      sending.value = false;
      return out;
    },
    discard: () => busy(d, ref(false), async () => {
      if (d.base.value) await d.client.api.call('email_inbox.draft.discard', { id: d.base.value.id });
      startAgain(d);
    }),
    take: () => busy(d, taking, () => takeIt(d)),
    loadLatest: async () => {
      await d.read.reload();
      adopt(d, d.read.server.value);
    },
  };
}

export type UseDraft = ReturnType<typeof useDraft>;
