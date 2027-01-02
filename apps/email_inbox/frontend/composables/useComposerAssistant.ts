// The composer's side of the assistant (EMAIL_INBOX-F19). The inbox's page reaches the open composer through
// `COMPOSER_SLOT` while it is ready: what it holds (`state`, with a version that moves with every change) and `write`,
// which puts the assistant's whole text in place of what it holds, unfolds it onto the reply, marks it as the
// assistant's and highlights what is new; it is kept like any draft. «Undo» goes back one version at a time, down to what
// the person wrote. Typing by hand makes the text the person's again. Its button opens the assistant beside the page.
import { assistantConfig, useAssistant } from '@erplora/ui/components';
import type { useSession } from '@erplora/ui/shell';
import { type InjectionKey, inject, nextTick, onBeforeUnmount, type Ref, ref, shallowRef, watch } from 'vue';

import { changedRange, type ComposerState, type Holder, type Wanted } from '../lib/composerTools';
import { type DraftForm, formOf } from '../lib/draftForm';
import type { DraftOut } from '../../../../frontend/generated/operation-types/email_inbox';

/** The open composer, as the inbox's page reaches it. */
export interface ComposerHandle {
  state: () => ComposerState;
  write: (change: Wanted) => void;
}

/** Where a composer tells the inbox's page it is open: `attach` hands it, and what it returns takes it back. */
export const COMPOSER_SLOT: InjectionKey<{ attach: (handle: ComposerHandle) => () => void }> = Symbol('email_inbox.composer');

/** What of a draft the assistant reads and writes. */
interface DraftPart {
  form: Ref<DraftForm>;
  ready: Ref<boolean>;
  hidden: Ref<boolean>;
  /** Moves when the composer goes on with another draft (`useDraft`). */
  generation: Readonly<Ref<number>>;
  other: Ref<Pick<DraftOut, 'author_name'> | null>;
  onItsWay: Ref<Pick<DraftOut, 'author_name' | 'mine'> | null>;
}

interface Options {
  draft: DraftPart;
  open: Ref<boolean>;
  /** The composer is on its internal note: a write takes it back to the reply, as it was. */
  noting: Ref<boolean>;
  reply: boolean;
  conversationId: string | null;
  /** A reply's conversation as the inbox names it, the account it is written from, whether it answers all and the
   *  email a forward forwards. */
  about: () => Pick<ComposerState, 'subject' | 'contact' | 'account' | 'toAll' | 'forwards'>;
  /** The composer on the page, brought into view once written. */
  shown: () => HTMLElement | undefined;
}

let composers = 0;

function holderOf(draft: DraftPart): Holder {
  const theirs = draft.other.value;
  if (theirs) return { kind: 'theirs', author: theirs.author_name };
  const going = draft.onItsWay.value;
  return going ? { kind: 'sending', author: going.author_name, mine: going.mine } : { kind: 'own' };
}

/** Whether the host lets this person use the assistant: a page where none is set up (the SaaS, a test) offers none. */
export function assistantAllowed(session: ReturnType<typeof useSession>): boolean {
  try {
    const config = assistantConfig();
    return config.canUse ? config.canUse(session) : true;
  } catch {
    return false;
  }
}

/** What the composer holds, as versions: a count that moves with every change, whether the last one is the assistant's
 *  (`put`, marked, with what it changed) or the person's, which leaves it unmarked, and what it held before each of
 *  the assistant's writes; all of it starts again with another draft. */
function useVersions(draft: DraftPart) {
  const version = ref(0);
  const marked = ref(false);
  const changed = shallowRef<{ start: number; end: number } | null>(null);
  /** What the composer held before each of the assistant's writes, for «Undo». */
  const history = shallowRef<DraftForm[]>([]);
  /** The form as the assistant left it: a change that is not it is the person's. */
  let left: string | null = null;
  watch(
    draft.form,
    (form) => {
      if (left !== null && JSON.stringify(form) === left) return;
      left = null;
      version.value += 1;
      marked.value = false;
      changed.value = null;
    },
    { deep: true },
  );
  watch(() => [draft.other.value, draft.onItsWay.value], () => (version.value += 1));
  // A draft sent, scheduled, thrown away, taken or loaded again ends its versions: «Undo» never brings one back.
  watch(draft.generation, () => {
    history.value = [];
    left = null;
    marked.value = false;
    changed.value = null;
  });
  function put(form: DraftForm): void {
    left = JSON.stringify(form);
    draft.form.value = form;
    version.value += 1;
  }
  return { version, marked, changed, history, put };
}

/** `handle` reaches the inbox's page while the draft is ready, until the composer goes. */
function reachThePage(handle: ComposerHandle, ready: Ref<boolean>): void {
  const slot = inject(COMPOSER_SLOT, null);
  let detach: (() => void) | null = null;
  watch(
    ready,
    (now) => {
      if (now && !detach && slot) detach = slot.attach(handle);
    },
    { immediate: true },
  );
  onBeforeUnmount(() => detach?.());
}

export function useComposerAssistant(options: Options) {
  const { draft, open, noting, reply } = options;
  const id = `composer-${(composers += 1)}`;
  const { version, marked, changed, history, put } = useVersions(draft);

  function write(change: Wanted): void {
    const now = formOf(draft.form.value);
    history.value = [...history.value, now];
    const to = change.to?.map((address) => ({ address, name: now.to.find((one) => one.address === address)?.name ?? '' }));
    put({ ...now, text: change.text, ...(to ? { to } : {}), ...(change.subject !== undefined ? { subject: change.subject } : {}) });
    marked.value = true;
    changed.value = changedRange(now.text, change.text);
    if (reply) noting.value = false;
    open.value = true;
    void nextTick(() => options.shown()?.scrollIntoView({ block: 'nearest' }));
  }

  function undo(): void {
    const previous = history.value.at(-1);
    if (!previous) return;
    history.value = history.value.slice(0, -1);
    const now = formOf(draft.form.value);
    put(reply ? { ...now, text: previous.text } : { ...now, text: previous.text, to: previous.to, subject: previous.subject });
    changed.value = null;
    marked.value = history.value.length > 0;
  }

  reachThePage(
    {
      state: () => ({
        id,
        version: version.value,
        kind: reply ? 'reply' : 'new',
        conversationId: options.conversationId,
        ...options.about(),
        form: draft.form.value,
        hidden: draft.hidden.value,
        holder: holderOf(draft),
        assisted: history.value.length > 0,
      }),
      write,
    },
    draft.ready,
  );

  return {
    marked,
    changed,
    undo,
    /** The assistant opens beside the page, which says what is open. */
    ask: () => useAssistant().setOpen(true),
  };
}
