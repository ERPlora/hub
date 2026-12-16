// The assistant beside the inbox (EMAIL_INBOX-F19). While a composer is open, the page offers the model its two tools
// and says above the panel what is open; the turn never takes that to the Hub, the model learns it with the read. A
// write lands only in the composer and version read: never after «Stop», never in another conversation opened
// meanwhile, never over what the person typed meanwhile. To of a new email never takes an address the person did not
// say and no customer card has. Under the answer, the earlier conversations a read of the turn returned, as the person
// may open them.
import {
  type AssistantPageContext,
  type AssistantPageReceipt,
  type ChatMessage,
  pageReply,
  useAssistant,
  useAssistantPageContext,
  useAssistantPageTools,
} from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { provide, shallowRef } from 'vue';

import { addressesNotSaid, type ComposerState, NOT_OPEN, READ_TOOL, readOut, versionOf, wanted, type Wanted, whyKept, WRITE_TOOL, writeRefusal } from '../lib/composerTools';
import { reviewedIn, saidByThePerson } from '../lib/reviewedConversations';
import type { ConversationOut } from '../operations/conversations';
import { COMPOSER_SLOT, type ComposerHandle } from './useComposerAssistant';

/** The words of the action that, on a phone, closes the assistant to show what it wrote. */
const SEE_THE_DRAFT = 'email_inbox.assistant.seeDraft';
const LEFT_OUT = 'The person did not tell you these addresses and no customer card has them: they are not in To. Ask the person.';
const NONE_IN =
  'The person did not tell you these addresses and no customer card has them: none went in, and To was left as it was. Ask the person.';

type Client = ReturnType<typeof useLiveClient>;

const subjectOf = (change: Wanted) => (change.subject !== undefined ? { subject: change.subject } : {});

type Say = (key: string) => string;

/** What the panel says of the open composer: what it is and, while the assistant may write in it, what to ask. */
function contextOf(state: ComposerState | undefined, t: Say): AssistantPageContext | null {
  if (!state) return null;
  const said: AssistantPageContext =
    state.kind === 'new'
      ? { icon: 'ion:create-outline', title: t('email_inbox.compose.title') }
      : { icon: 'ion:mail-outline', ...(state.subject ? { title: state.subject, subtitle: state.contact } : { title: state.contact }) };
  if (state.holder.kind !== 'own') return said;
  const asking =
    state.kind === 'new'
      ? { prompt: t('email_inbox.assistant.new.prompt'), placeholder: t('email_inbox.assistant.new.placeholder') }
      : {
          prompt: t('email_inbox.assistant.reply.prompt'),
          suggestion: t('email_inbox.assistant.reply.suggestion'),
          placeholder: t('email_inbox.assistant.reply.placeholder'),
        };
  return { ...said, ...asking, ...(state.assisted ? { placeholder: t('email_inbox.assistant.adjust') } : {}) };
}

/** The receipt of the earlier conversations `ids`, each read as the person may see it; none when none can be read. */
async function receiptOf(client: Client, ids: readonly string[]): Promise<AssistantPageReceipt | undefined> {
  const read = (id: string) => client.api.call('email_inbox.conversation.detail', { id }).catch(() => null) as Promise<ConversationOut | null>;
  const found = (await Promise.all(ids.map(read))).filter((one): one is ConversationOut => one !== null);
  if (!found.length) return undefined;
  const contacts = new Set(found.map((one) => one.display_name));
  const [contact] = contacts;
  const sentence: Pick<AssistantPageReceipt, 'key' | 'values'> =
    contacts.size === 1 ? { key: 'email_inbox.assistant.reviewedWith', values: { contact } } : { key: 'email_inbox.assistant.reviewed' };
  return {
    icon: 'ion:search-outline',
    ...sentence,
    links: found.map((one) => ({
      title: one.subject,
      date: one.last_message_at ?? one.created_at,
      path: `/email_inbox/inbox?conversation=${one.id}`,
      icon: one.channel === 'chat' ? 'ion:chatbubbles-outline' : 'ion:mail-outline',
    })),
  };
}

async function isCustomer(client: Client, address: string): Promise<boolean> {
  const page = (await client.api.call('customer.customer.list', { search: address, limit: 5 })) as { rows: { email?: string | null }[] };
  return page.rows.some((row) => row.email?.toLowerCase() === address.toLowerCase());
}

export function useInboxAssistant(t: Say) {
  const open = shallowRef<ComposerHandle | null>(null);
  provide(COMPOSER_SLOT, {
    attach(handle) {
      open.value = handle;
      return () => {
        if (open.value === handle) open.value = null;
      };
    },
  });
  const client = useLiveClient();
  /** The reads already said under an answer. */
  const said = new Set<string>();

  /** `handle`, if it is still the open composer and may be written with `args`; else why not, thrown for the model. */
  function writable(handle: ComposerHandle | null, args: Record<string, unknown>): ComposerHandle {
    const why = handle && open.value === handle ? writeRefusal(args, handle.state()) : NOT_OPEN;
    if (why) throw new Error(why);
    return handle!;
  }

  function read() {
    if (!open.value) throw new Error(NOT_OPEN);
    return readOut(open.value.state());
  }

  async function write(args: Record<string, unknown>, signal: AbortSignal) {
    const handle = writable(open.value, args);
    const state = handle.state();
    const change = wanted(args, state);
    const thread: ChatMessage[] = useAssistant().state.thread.conversation;
    const reviewed = reviewedIn(thread, state.conversationId, said);
    const hearers = { said: saidByThePerson(thread), already: state.form.to.map((one) => one.address), isCustomer: (address: string) => isCustomer(client, address) };
    const [left, receipt] = await Promise.all([addressesNotSaid(change.to ?? [], hearers), receiptOf(client, reviewed.ids)]);
    if (signal.aborted) return undefined;
    // With none of its addresses allowed, To stays as the person typed it.
    const to = change.to?.filter((one) => !left.includes(one));
    writable(handle, args).write({ text: change.text, kept: change.kept, ...(to?.length ? { to } : {}), ...subjectOf(change) });
    reviewed.calls.forEach((call) => said.add(call));
    const notes = {
      ...(left.length ? { left_out_of_to: left, why: to?.length ? LEFT_OUT : NONE_IN } : {}),
      ...(change.kept.length ? { kept: change.kept, why_kept: whyKept(state) } : {}),
    };
    return pageReply({ answer: { written: true, version: versionOf(handle.state()), ...notes }, ...(receipt ? { receipt } : {}), seeOnPage: SEE_THE_DRAFT });
  }

  useAssistantPageTools(() =>
    open.value
      ? [
          { ...READ_TOOL, run: read },
          { ...WRITE_TOOL, run: write },
        ]
      : [],
  );
  useAssistantPageContext(() => contextOf(open.value?.state(), t));
}
