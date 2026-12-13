// Which conversation the chat page shows. The device's cookie, which the Hub leaves, says which conversations are its
// own: an email's link carries a conversation's key in the fragment (`/p/<slug>/chat#<key>`), which no request sends to
// the server, so the page takes it from there, wipes it from the address bar and has the Hub give that conversation to
// this device; without a link, the device's newest conversation.
import { type ApiClient, ApiError } from '@erplora/ui/sdk';
import { readonly, type Ref, ref } from 'vue';

export interface LinkDeps {
  location: Pick<Location, 'hash' | 'pathname' | 'search'>;
  history: Pick<History, 'state' | 'replaceState'>;
}

function browser(): LinkDeps {
  return { location: window.location, history: window.history };
}

export interface ConversationId {
  /** '' while the page shows no conversation. */
  id: Readonly<Ref<string>>;
  /** While the page asks which conversation to show. */
  finding: Readonly<Ref<boolean>>;
  /** Why the conversation the page had is not there; '' when it is. */
  lost: Readonly<Ref<string>>;
  /** Settles once the page knows which conversation to show. */
  found: Promise<void>;
  keep(value: string): void;
  forget(reason: string): void;
}

const said = (error: unknown): string => (error instanceof ApiError ? error.message : String(error));

export function useConversationId(api: ApiClient, deps: LinkDeps = browser()): ConversationId {
  const id = ref('');
  const finding = ref(true);
  const lost = ref('');
  const link = deps.location.hash.slice(1);
  if (link) deps.history.replaceState(deps.history.state, '', `${deps.location.pathname}${deps.location.search}`);

  async function find(): Promise<void> {
    try {
      if (link) {
        id.value = (await api.call('chat.public.open', { key: link })).conversation_id;
      } else {
        id.value = (await api.call('chat.public.conversations', {})).conversations[0]?.id ?? '';
      }
    } catch (error) {
      lost.value = said(error);
    } finally {
      finding.value = false;
    }
  }

  function keep(value: string): void {
    id.value = value;
    lost.value = '';
  }

  function forget(reason: string): void {
    id.value = '';
    lost.value = reason;
  }

  return { id: readonly(id), finding: readonly(finding), lost: readonly(lost), found: find(), keep, forget };
}
