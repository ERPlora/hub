// The key of a customer's conversation, which opens it to whoever holds it. The browser keeps it by the business's slug:
// the provisional key the first message gives, or an email's. An email's link brings its key in the page's address
// (`/chat/<key>`), where it stays: the server's logs never write it (`base/link_keys.py`). Before its first use the page
// confirms that email with it, so the provisional key opens the conversation no more, and it takes the place of the kept
// one only once it opens its conversation, so an old link does not lose the conversation the browser had. The link to
// stop the emails is the same with `?emails=off`.
import type { ApiClient } from '@erplora/ui/sdk';
import { readonly, type Ref, ref } from 'vue';
import type { RouteLocationNormalizedLoaded } from 'vue-router';

/** What the page's address brings: an email's key, and whether it is the link to stop the emails. */
export interface ConversationLink {
  key: string;
  stopEmails: boolean;
}

export const NO_LINK: ConversationLink = { key: '', stopEmails: false };

/** The link of the page's route: `/chat/<key>`, with `?emails=off` on the link to stop the emails. */
export function linkOf(route: Pick<RouteLocationNormalizedLoaded, 'params' | 'query'>): ConversationLink {
  const key = typeof route.params.key === 'string' ? route.params.key : '';
  return { key, stopEmails: key !== '' && route.query.emails === 'off' };
}

export interface KeyDeps {
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
}

function browser(): KeyDeps {
  return { storage: globalThis.localStorage };
}

export interface ConversationKey {
  /** '' while this browser has no conversation with the business. */
  key: Readonly<Ref<string>>;
  /** The page was opened with the link to stop the emails, which only asks the customer. */
  stopEmails: boolean;
  keep(value: string): void;
  /** The key opened its conversation: a link's key takes the place of the kept one. */
  opened(): void;
  /** The key is a link's that has yet to open its conversation. */
  unproven(): boolean;
  /** Confirms the email of a link's key that has yet to open its conversation; nothing for any other key. */
  confirm(api: ApiClient): Promise<void>;
  forget(): void;
}

export function useConversationKey(slug: string, link: ConversationLink = NO_LINK, deps: KeyDeps = browser()): ConversationKey {
  const name = `chat.key.${slug}`;
  const kept = deps.storage.getItem(name) ?? '';
  /** A link's key not yet seen opening its conversation; '' once it did, or without one. */
  let unproven = link.key === kept ? '' : link.key;
  const key = ref(link.key || kept);

  function keep(value: string): void {
    unproven = '';
    key.value = value;
    deps.storage.setItem(name, value);
  }

  function opened(): void {
    if (unproven) keep(unproven);
  }

  function forget(): void {
    if (!unproven) deps.storage.removeItem(name);
    unproven = '';
    key.value = '';
  }

  async function confirm(api: ApiClient): Promise<void> {
    if (unproven) await api.call('chat.public.confirm', { key: unproven });
  }

  return { key: readonly(key), stopEmails: link.stopEmails, keep, opened, unproven: () => !!unproven, confirm, forget };
}
