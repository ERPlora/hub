// What a composer writes, kept as a draft in the Hub: saved a while after the person stops, from the version it starts
// from, so a save based on an older one is refused and said, never written over. A reply follows its conversation's
// draft live: the person's own is taken from another device while nothing is unsaved here, somebody else's is read
// (with whether they are typing) until it is taken, and one on its way is read in the composer's place until it leaves
// or is undone. A new email is read back once by its id. Leaving the browser with something not kept yet asks first.
// Sending it and scheduling it for later both save what is unsaved first and start a new draft once the Hub takes it.
import type { ApiError } from '@erplora/ui/sdk';
import { computed, onBeforeUnmount, readonly, type Ref, ref, watch } from 'vue';

import { blank, formOf, refusedIn } from '../lib/draftForm';
import type { DraftOut, DraftSentOut } from '../operations/drafts';
import { keep, nothingLeftUnsaved } from './draftSave';
import { accountOf, adopt, type Draft, draftOf, type DraftTarget, type SaveAsk, startAgain } from './draftState';
import { type DraftSaver, useDraftSaver } from './useDraftSaver';
import { useMinuteClock } from './useKeptDraft';

/** How long after its last save somebody else's draft says they are typing. */
const TYPING_MS = 2 * 60 * 1000;

/** What the Hub says of the draft, shown unless something is unsaved here. */
function follow(d: Draft): void {
  watch(d.read.server, (server) => {
    if (d.dirty.value) return;
    if (server && server.id === d.base.value?.id && server.version === d.base.value?.version) return;
    if (!server && d.base.value) d.key.value = crypto.randomUUID();
    adopt(d, server);
  });
  watch(d.start, (start) => {
    if (d.base.value || d.locked.value) return;
    if (!d.dirty.value) adopt(d, null);
    else if (d.form.value.to.length === 0 && d.snapshot.value.form.to.length === 0) {
      // Typed before it was known whom a reply goes to: it goes there, and the rest stays as typed.
      d.form.value = { ...d.form.value, to: formOf(start).to };
      d.snapshot.value = { ...d.snapshot.value, form: { ...d.snapshot.value.form, to: formOf(start).to } };
    }
  });
}

/** Hand the draft as the person sees it, saved first, to ``ask`` (send it, or schedule it); `null` with the reason when
 *  it does not go. */
async function sendIt<T>(d: Draft, saver: DraftSaver, ask: (base: DraftOut) => Promise<T>): Promise<T | null> {
  d.error.value = '';
  try {
    const base = (await saver.flush()) ? d.base.value : null;
    if (!base) {
      d.error.value = d.conflict.value || d.saveError.value;
      return null;
    }
    const out = await ask(base);
    startAgain(d);
    return out;
  } catch (failure) {
    d.error.value = (failure as ApiError).message;
    d.refused.value = refusedIn((failure as ApiError).fields, d.form.value);
    return null;
  }
}

/** Run ``job`` with ``flag`` up. */
async function going<T>(flag: Ref<boolean>, job: () => Promise<T>): Promise<T> {
  flag.value = true;
  try {
    return await job();
  } finally {
    flag.value = false;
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

/** Throw the draft away, also what a save on its way keeps meanwhile. */
async function discardIt(d: Draft, saver: DraftSaver): Promise<void> {
  await saver.settle();
  if (d.base.value) await d.client.api.call('email_inbox.draft.discard', { id: d.base.value.id });
  startAgain(d);
}

/** The draft as the Hub keeps it now; a new one, with a key of its own, if it has none any more. */
async function loadLatest(d: Draft): Promise<void> {
  await d.read.reload();
  if (d.read.server.value) adopt(d, d.read.server.value);
  else startAgain(d);
}

/** Whether ``ready`` is true, once it is. */
export function once(ready: Readonly<Ref<boolean>>): Promise<void> {
  if (ready.value) return Promise.resolve();
  return new Promise((resolve) => {
    const stop = watch(ready, (now) => {
      if (!now) return;
      stop();
      resolve();
    });
  });
}

/** Save now, asking the Hub ``ask`` besides what is written (a reply to all, the email a forward forwards), once the
 *  draft kept is known; a reply with nobody in To asks whom it goes to too. Nothing is asked while somebody else's
 *  reply or one on its way is shown: its line says why. Whether it was saved. */
async function requestIt(d: Draft, saver: DraftSaver, ask: SaveAsk): Promise<boolean> {
  await once(d.read.ready);
  if (d.locked.value) return false;
  const nobody = 'conversationId' in d.target && !('to' in ask) && d.form.value.to.length === 0;
  d.ask.value = { ...d.ask.value, ...(nobody ? { to: null } : {}), ...ask };
  return (await saver.flush()) && d.ask.value === null;
}

/** Leaving the browser (a reload, the tab closed) with something not kept yet asks first, as the browser asks. */
function askBeforeTheBrowserLeaves(d: Draft): void {
  const ask = (event: BeforeUnloadEvent) => {
    if (!d.dirty.value || d.locked.value) return;
    event.preventDefault();
    event.returnValue = '';
  };
  window.addEventListener('beforeunload', ask);
  onBeforeUnmount(() => window.removeEventListener('beforeunload', ask));
}

/** Kept a while after each change: of the form, the files, or the account a new email goes from. A change that leaves
 *  nothing unsaved after a save that failed says it is kept again. */
function keepWhileWriting(d: Draft): DraftSaver {
  const saver = useDraftSaver(() => keep(d));
  const changes = [d.form, () => d.file.added.value, () => d.file.kept.value, () => accountOf(d.target)];
  watch(
    changes,
    () => {
      if (d.locked.value) return;
      if (d.dirty.value) saver.schedule();
      else nothingLeftUnsaved(d);
    },
    { deep: true },
  );
  onBeforeUnmount(() => d.dirty.value && void saver.flush());
  askBeforeTheBrowserLeaves(d);
  return saver;
}

export function useDraft(target: DraftTarget, onSaved?: (saved: DraftOut) => void) {
  const d = draftOf(target, onSaved);
  follow(d);
  const saver = keepWhileWriting(d);
  const now = useMinuteClock();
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
    error: d.error,
    refused: d.refused,
    loadError: d.read.loadError,
    ready: d.read.ready,
    other: d.other,
    onItsWay: d.onItsWay,
    locked: d.locked,
    typing: computed(() => !!d.other.value && now.value - Date.parse(d.other.value.saved_at) < TYPING_MS),
    mine: d.base,
    /** Something is not kept yet. */
    dirty: d.dirty,
    generation: readonly(d.generation),
    hidden: d.hidden,
    written: computed(() => !blank(d.form.value, d.start.value, d.file.count.value)),
    holding: computed(() => d.dirty.value && d.state.value === 'failed'),
    sending,
    taking,
    flush: () => saver.flush(),
    request: (ask: SaveAsk): Promise<boolean> => requestIt(d, saver, ask),
    send: (): Promise<DraftSentOut | null> =>
      going(sending, () => sendIt(d, saver, (base) => d.client.api.call('email_inbox.draft.send', { id: base.id, version: base.version }))),
    schedule: (at: string): Promise<DraftOut | null> =>
      going(sending, () =>
        sendIt(d, saver, (base) => d.client.api.call('email_inbox.draft.schedule', { id: base.id, version: base.version, send_at: at })),
      ),
    discard: () => busy(d, ref(false), () => discardIt(d, saver)),
    take: () => busy(d, taking, () => takeIt(d)),
    loadLatest: () => loadLatest(d),
  };
}

export type UseDraft = ReturnType<typeof useDraft>;
