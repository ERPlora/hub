// The ways a composer writes: a reply to whom the email asks or to all, a forward (handed to the page, which opens it in
// the composer's place) or an internal note. What it shows is what its draft is, so the folded line opens that same way;
// only the person, picking Reply or Reply all on purpose (in its menu, the conversation's top or an email's buttons),
// changes whom it goes to, and that is asked of the Hub. A button that asks for the way the person's own draft already
// answers that email only opens it. Leaving the note, folding and reopening, or taking up a draft never touches To, Cc
// nor Bcc. A draft a button created is thrown away when the composer goes if it was left as the button left it; one
// that was there before, taken from somebody else or brought back with «Undo» never goes by itself. What is picked or
// pressed before the draft kept is read (a composer just back from a forward, a slow network) is decided once it is, and
// what is pressed while the reply before is on its way, once it has left or is undone: until then the Hub keeps no
// other draft in the conversation.
import type { InboxComposerMode } from '@erplora/ui/components';
import { computed, onBeforeUnmount, ref, type Ref, watch } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import { type Answering, askFor } from '../lib/answering';
import { formOf } from '../lib/draftForm';
import type { MessageOut } from '../../../../frontend/generated/operation-types/email_inbox';
import type { SaveAsk } from './draftState';
import { once, type UseDraft } from './useDraft';

export interface ReplyModesOptions {
  draft: Pick<UseDraft, 'mine' | 'other' | 'onItsWay' | 'dirty' | 'written' | 'form' | 'files' | 'request' | 'discard' | 'ready'>;
  /** A reply in a conversation; otherwise a new email, or a forward with ``forwardOf``. */
  reply: boolean;
  forwardOf: () => MessageOut | undefined;
  /** The email a reply answers. */
  answered: () => MessageOut | undefined;
  open: Ref<boolean>;
  onForward: (message: MessageOut) => void;
  onReply: (mode: Answering) => void;
}

type Translate = ReturnType<typeof useT>;

/** The ways of a composer, in its menu: a forward's, a new email's, or a reply's with the way its draft already is
 *  first, which the folded line opens. */
function waysOf(t: Translate, kind: 'reply' | 'forward' | 'new', toAll: boolean): InboxComposerMode[] {
  const reply = { value: 'reply', label: t('email_inbox.composer.reply'), icon: 'ion:arrow-undo-outline' };
  const all = { value: 'replyAll', label: t('email_inbox.composer.replyAll'), icon: 'mdi:reply-all-outline' };
  const forward = { value: 'forward', label: t('email_inbox.composer.forward'), icon: 'ion:arrow-redo-outline' };
  if (kind === 'forward') return [reply, all, forward];
  if (kind === 'new') return [{ value: 'new', label: t('email_inbox.compose.title'), icon: 'ion:create-outline' }];
  const note = { value: 'note', label: t('email_inbox.composer.note'), icon: 'ion:document-text-outline', note: true };
  return [...(toAll ? [all, reply] : [reply, all]), forward, note];
}

/** A draft a button creates and the person leaves as the button left it goes when the composer does. The mark is set
 *  only on a draft the request creates, moves with another request while nobody touched it, and is forgotten once that
 *  draft is sent, scheduled or thrown away; one that was there before, taken from somebody else or brought back with
 *  «Undo» never goes by itself. What it returns asks the Hub, once the draft kept is read. */
function untouchedGoes(draft: ReplyModesOptions['draft']) {
  let started: string | null = null;
  const now = () => JSON.stringify({ form: formOf(draft.form.value), files: draft.files.value.map((one) => one.key) });
  const untouched = () => started !== null && !!draft.mine.value && !draft.dirty.value && now() === started;
  watch(
    () => draft.mine.value?.id,
    (id, was) => {
      if (was !== undefined && id !== was) started = null;
    },
  );
  onBeforeUnmount(() => {
    if (untouched()) void draft.discard();
  });
  return async (ask: SaveAsk, created?: boolean): Promise<void> => {
    await once(draft.ready);
    const marked = (created ?? (!draft.mine.value && !draft.written.value)) || untouched();
    if (await draft.request(ask)) started = marked ? now() : null;
  };
}

/** The email a reply answers handed to the page for a forward, once the draft kept is read. */
async function forwardAnswered(options: ReplyModesOptions): Promise<void> {
  await once(options.draft.ready);
  const message = options.answered();
  if (message) options.onForward(message);
}

/** Once the reply before is no longer on its way (it has left, or it is undone), the composer open again: the Hub keeps
 *  no other draft in the conversation until then. */
async function afterItsWay(options: ReplyModesOptions): Promise<void> {
  if (!options.draft.onItsWay.value) return;
  await once(computed(() => !options.draft.onItsWay.value));
  options.open.value = true;
}

export function useReplyModes(options: ReplyModesOptions) {
  const { draft } = options;
  const t = useT();
  const noting = ref(false);
  /** The draft shown is a reply to all, as the Hub keeps it. */
  const toAll = computed(() => !!(draft.mine.value ?? draft.other.value ?? draft.onItsWay.value)?.reply_all);
  const answering = computed<Answering>(() => (toAll.value ? 'replyAll' : 'reply'));
  const request = untouchedGoes(draft);

  /** Once the draft kept is read, asks the Hub for ``how``, answering ``messageId`` when it is another email of the
   *  thread: the menu only for another way, a button unless the person's own draft already answers that way. */
  async function settle(how: Answering, button: boolean, messageId?: string): Promise<void> {
    await once(draft.ready);
    await afterItsWay(options);
    const another = messageId && messageId !== options.answered()?.id ? messageId : undefined;
    if (how === answering.value && !another && (!button || draft.mine.value)) return;
    await request(askFor(how, another));
  }

  /** Answer as ``how`` says, from the page: opened, the Hub asked once the draft kept is read. */
  async function answer(how: Answering, messageId?: string): Promise<void> {
    options.open.value = true;
    noting.value = false;
    await settle(how, true, messageId);
  }

  function pick(value: string): void {
    if (value === 'note') {
      noting.value = true;
    } else if (options.forwardOf()) {
      if (value !== 'forward') options.onReply(value as Answering);
    } else if (value === 'forward') {
      void forwardAnswered(options);
    } else {
      noting.value = false;
      void settle(value as Answering, false);
    }
  }

  const mode = computed<string>({
    get: () => {
      if (options.forwardOf()) return 'forward';
      if (!options.reply) return 'new';
      return noting.value ? 'note' : answering.value;
    },
    set: pick,
  });

  const kind = () => (options.forwardOf() ? 'forward' : options.reply ? 'reply' : 'new');
  const modes = computed(() => waysOf(t, kind(), toAll.value));

  /** A new forward is kept at once with the email it forwards: its files come with that first save. */
  async function startForward(source: MessageOut): Promise<void> {
    const created = !draft.mine.value;
    const subject = /^fwd?:/i.test(source.subject) ? source.subject : t('email_inbox.composer.forwardSubject', { subject: source.subject });
    draft.form.value = { ...draft.form.value, subject };
    await request({ forward_of_id: source.id }, created);
  }

  return { mode, modes, noting, toAll, answer, startForward };
}
