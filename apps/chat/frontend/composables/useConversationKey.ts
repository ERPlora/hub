// The key of a customer's conversation, which opens it to whoever holds it. The browser keeps it by the business's slug;
// a personal link carries it in the fragment (`/p/<slug>/chat#<key>`), which no request sends to the server, and the
// page takes it from there and wipes it from the address bar. A link's key takes the place of the kept one only once it
// opens its conversation, so an old link does not lose the conversation the browser had. The link to stop the emails is
// the same with a mark after the key (`#<key>&emails=off`).
import { readonly, type Ref, ref } from 'vue';

/** The mark of the link to stop the emails, after the key in the fragment. */
const STOP_EMAILS = 'emails=off';

export interface KeyDeps {
  storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
  location: Pick<Location, 'hash' | 'pathname' | 'search'>;
  history: Pick<History, 'state' | 'replaceState'>;
}

function browser(): KeyDeps {
  return { storage: globalThis.localStorage, location: window.location, history: window.history };
}

export interface ConversationKey {
  /** '' while this browser has no conversation with the business. */
  key: Readonly<Ref<string>>;
  /** The page was opened with the link to stop the emails, which only asks the customer. */
  stopEmails: boolean;
  keep(value: string): void;
  /** The key opened its conversation: a link's key takes the place of the kept one. */
  opened(): void;
  forget(): void;
}

export function useConversationKey(slug: string, deps: KeyDeps = browser()): ConversationKey {
  const name = `chat.key.${slug}`;
  const [fromLink, ...marks] = deps.location.hash.slice(1).split('&');
  if (fromLink) deps.history.replaceState(deps.history.state, '', `${deps.location.pathname}${deps.location.search}`);
  const kept = deps.storage.getItem(name) ?? '';
  /** A link's key not yet seen opening its conversation; '' once it did, or without one. */
  let unproven = fromLink === kept ? '' : fromLink;
  const key = ref(fromLink || kept);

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

  return { key: readonly(key), stopEmails: !!fromLink && marks.includes(STOP_EMAILS), keep, opened, forget };
}
