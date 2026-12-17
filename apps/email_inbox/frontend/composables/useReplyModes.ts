// The ways a composer writes: a reply to whom the email asks or to all, a forward (handed to the page, which opens it in
// the composer's place) or an internal note. What it shows is what its draft is, so the folded line opens that same way;
// only the person, picking Reply or Reply all on purpose (in its menu, the conversation's top or an email's buttons),
// changes whom it goes to, and that is asked of the Hub each time. Leaving the note, folding and reopening, or taking up
// a draft never touches To, Cc nor Bcc. A draft a button started is thrown away when the composer goes if it was left as
// the button left it.
import type { InboxComposerMode } from '@erplora/ui/components';
import { computed, onBeforeUnmount, ref, type Ref } from 'vue';

import { useT } from '../../../../base/frontend/lib/translate';
import { type Answering, askFor } from '../lib/answering';
import { formOf } from '../lib/draftForm';
import type { MessageOut } from '../operations/messages';
import type { UseDraft } from './useDraft';

export interface ReplyModesOptions {
  draft: Pick<UseDraft, 'mine' | 'other' | 'onItsWay' | 'dirty' | 'form' | 'files' | 'request' | 'discard' | 'ready'>;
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

export function useReplyModes(options: ReplyModesOptions) {
  const { draft } = options;
  const t = useT();
  const noting = ref(false);
  /** The draft shown is a reply to all, as the Hub keeps it. */
  const toAll = computed(() => !!(draft.mine.value ?? draft.other.value ?? draft.onItsWay.value)?.reply_all);
  const answering = computed<Answering>(() => (toAll.value ? 'replyAll' : 'reply'));
  /** The composer as a button left it, or `null`: a draft left like that is not kept. */
  let started: string | null = null;
  const now = () => JSON.stringify({ form: formOf(draft.form.value), files: draft.files.value.map((one) => one.key) });

  async function ask(how: Answering, messageId?: string): Promise<void> {
    if (await draft.request(askFor(how, messageId))) started = now();
  }

  /** Answer as ``how`` says, from the page: opened, answering ``messageId`` when it is another email of the thread. */
  async function answer(how: Answering, messageId?: string): Promise<void> {
    options.open.value = true;
    noting.value = false;
    await ask(how, messageId && messageId !== options.answered()?.id ? messageId : undefined);
  }

  function pick(value: string): void {
    if (value === 'note') {
      noting.value = true;
    } else if (options.forwardOf()) {
      if (value !== 'forward') options.onReply(value as Answering);
    } else if (value === 'forward') {
      const message = options.answered();
      if (message) options.onForward(message);
    } else {
      noting.value = false;
      if (value !== answering.value) void ask(value as Answering);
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
    const subject = /^fwd?:/i.test(source.subject) ? source.subject : t('email_inbox.composer.forwardSubject', { subject: source.subject });
    draft.form.value = { ...draft.form.value, subject };
    if (await draft.request({ forward_of_id: source.id })) started = now();
  }

  onBeforeUnmount(() => {
    if (started !== null && draft.mine.value && !draft.dirty.value && now() === started) void draft.discard();
  });

  return { mode, modes, noting, toAll, answer, startForward };
}
