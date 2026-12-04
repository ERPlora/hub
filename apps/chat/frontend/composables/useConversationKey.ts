// The key of a customer's conversation, which opens it to whoever holds it. The browser keeps it by the business's slug;
// a personal link carries it in the fragment (`/p/<slug>/chat#<key>`), which no request sends to the server, and the
// page takes it from there and wipes it from the address bar.
import { readonly, type Ref, ref } from 'vue';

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
  keep(value: string): void;
  forget(): void;
}

export function useConversationKey(slug: string, deps: KeyDeps = browser()): ConversationKey {
  const name = `chat.key.${slug}`;
  const fromLink = deps.location.hash.slice(1);
  if (fromLink) {
    deps.storage.setItem(name, fromLink);
    deps.history.replaceState(deps.history.state, '', `${deps.location.pathname}${deps.location.search}`);
  }
  const key = ref(deps.storage.getItem(name) ?? '');

  function keep(value: string): void {
    key.value = value;
    deps.storage.setItem(name, value);
  }

  function forget(): void {
    key.value = '';
    deps.storage.removeItem(name);
  }

  return { key: readonly(key), keep, forget };
}
