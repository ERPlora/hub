// What the composer holds of a draft: the form, the files, the person's own draft as the Hub last kept it and what was
// kept then (anything else is unsaved), and how the Hub's draft is shown: the person's own to go on with, somebody
// else's to read, or one on its way, read and locked in the composer's place so nobody starts another reply.
import type { InboxDraftState } from '@erplora/ui/components';
import { type LiveClient, useLiveClient } from '@erplora/ui/sdk';
import { computed, type ComputedRef, type Ref, ref, shallowRef } from 'vue';

import { type Translate, useT } from '../../../../base/frontend/lib/translate';
import { type DraftForm, formOf, noneRefused, type Refused, sameForm, startingForm } from '../lib/draftForm';
import type { DraftOut } from '../../../../frontend/generated/operation-types/email_inbox';
import { type DraftFiles, useDraftFiles } from './useDraftFiles';
import { type KeptDraft, useKeptDraft } from './useKeptDraft';

/** A reply in a conversation, or a new email from an account (one already saved, by its id). */
export type DraftTarget = { conversationId: string } | { accountId: () => string; draftId: string | null };

/** What the next save asks the Hub besides what is written: the email a reply answers, a reply to all, whom it goes to
 *  worked out by the Hub (`null`), or the email a forward forwards. */
export interface SaveAsk {
  answers_id?: string;
  reply_all?: boolean;
  to?: null;
  cc?: null | [];
  forward_of_id?: string;
}

interface Kept {
  form: DraftForm;
  /** The ids of the files the Hub keeps, joined. */
  kept: string;
  /** The account a new email is kept for. */
  account: string;
}

export interface Draft {
  client: LiveClient;
  /** What the composer says by itself, in the app's language. */
  t: Translate;
  target: DraftTarget;
  read: KeptDraft;
  file: DraftFiles;
  start: ComputedRef<DraftForm>;
  form: Ref<DraftForm>;
  /** The person's own draft as the Hub last kept it, to go on with; `null` while there is none. */
  base: Ref<DraftOut | null>;
  snapshot: Ref<Kept>;
  /** Asked of the next save, which then shows whom the Hub says it goes to. */
  ask: Ref<SaveAsk | null>;
  dirty: ComputedRef<boolean>;
  /** Somebody else's draft, read until it is taken. */
  other: ComputedRef<DraftOut | null>;
  /** A reply on its way, whoever sends it: read in the composer's place until it leaves or is undone. */
  onItsWay: ComputedRef<DraftOut | null>;
  locked: ComputedRef<boolean>;
  state: Ref<InboxDraftState | undefined>;
  savedAt: Ref<string | null>;
  conflict: Ref<string>;
  saveError: Ref<string>;
  /** Why the last send did not go, or why the draft came back from its way. */
  error: Ref<string>;
  /** The addresses the last send refused, marked in their lines. */
  refused: Ref<Refused>;
  /** Its addresses are not shown here: a save leaves them as they are unless some are written. */
  hidden: Ref<boolean>;
  key: { value: string };
  /** Moves each time the composer goes on with another draft, or with the Hub's instead of its own: sent, scheduled,
   *  thrown away, taken, loaded again, or back from its way. Never while the person writes and it is kept. */
  generation: Ref<number>;
  onSaved?: (saved: DraftOut) => void;
}

export const keptIds = (d: Draft) => d.file.kept.value.map((one) => one.id).join();

/** The account a new email goes from; a reply's is its conversation's. */
export const accountOf = (target: DraftTarget) => ('conversationId' in target ? '' : target.accountId());

export function draftOf(target: DraftTarget, onSaved?: (saved: DraftOut) => void): Draft {
  const read = useKeptDraft(target);
  const file = useDraftFiles();
  const form = ref<DraftForm>(startingForm([]));
  const snapshot = shallowRef<Kept>({ form: startingForm([]), kept: '', account: accountOf(target) });
  const server = () => read.server.value;
  const d: Draft = {
    client: useLiveClient(),
    t: useT(),
    target,
    read,
    file,
    start: computed(() => startingForm(read.replyTo.value)),
    form,
    base: shallowRef<DraftOut | null>(null),
    snapshot,
    ask: shallowRef<SaveAsk | null>(null),
    dirty: computed(
      () =>
        d.ask.value !== null ||
        file.added.value.length > 0 ||
        !sameForm(form.value, snapshot.value.form) ||
        keptIds(d) !== snapshot.value.kept ||
        // Opened before the person's accounts arrived, the one it goes from by default coming in is not a change.
        (snapshot.value.account !== '' && accountOf(target) !== snapshot.value.account),
    ),
    other: computed(() => (server()?.status === 'draft' && !server()?.mine ? server() : null)),
    onItsWay: computed(() => (server()?.status === 'sending' ? server() : null)),
    locked: computed(() => !!d.other.value || !!d.onItsWay.value),
    state: ref<InboxDraftState | undefined>(undefined),
    savedAt: ref<string | null>(null),
    conflict: ref(''),
    saveError: ref(''),
    error: ref(''),
    refused: shallowRef(noneRefused()),
    hidden: ref(false),
    key: { value: crypto.randomUUID() },
    generation: ref(0),
    onSaved,
  };
  return d;
}

/** The account a new email ``draft`` is kept for (the one chosen, without one); a reply has none of its own. */
function keptAccount(d: Draft, draft: DraftOut | null): string {
  if ('conversationId' in d.target) return '';
  return draft?.account_id ?? accountOf(d.target);
}

/** What is kept now: the form, the Hub's files and the account. */
export const keptNow = (d: Draft, form: DraftForm = formOf(d.form.value)): Kept => ({ form, kept: keptIds(d), account: accountOf(d.target) });

/** Show ``draft`` (or the start) as kept: nothing is unsaved after it. Only the person's own draft that is not on
 *  its way is gone on with; any other is only shown. */
export function adopt(d: Draft, draft: DraftOut | null): void {
  const own = draft?.mine && draft.status === 'draft' ? draft : null;
  d.base.value = own;
  d.ask.value = null;
  d.form.value = draft ? formOf(draft) : startingForm(d.read.replyTo.value);
  d.file.kept.value = draft?.attachments ?? [];
  d.file.added.value = [];
  d.snapshot.value = { ...keptNow(d), account: keptAccount(d, draft) };
  if (own) d.key.value = own.send_key;
  d.savedAt.value = own?.saved_at ?? null;
  d.state.value = own ? 'saved' : undefined;
  d.conflict.value = '';
  d.error.value = own?.error ?? '';
  d.refused.value = noneRefused();
  d.hidden.value = draft ? draft.to === null : d.read.replyHidden.value;
  d.generation.value += 1;
}

/** A new draft, with a key of its own. */
export function startAgain(d: Draft): void {
  d.key.value = crypto.randomUUID();
  adopt(d, null);
}
