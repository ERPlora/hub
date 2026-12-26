// What the inbox has open beside its list, kept in the address: a conversation (`?conversation=<id>`) or a new email
// (`?compose=new`, or its draft's id once it is kept). Opening one over the list is a step of the history, which the browser's or the system's Back
// undoes; another one over it takes that step; closing it with its own button goes back to the list instead of adding a
// step, or puts the list's address in its place when the entry behind is not that list (a link, a reload, filters
// changed since).
import { computed, shallowRef, watch } from 'vue';
import { type LocationQuery, type LocationQueryRaw, useRoute, useRouter } from 'vue-router';

import { closeAddressWindow } from '../../../../base/frontend/lib/address-window';

export type InboxPane = { kind: 'conversation'; id: string } | { kind: 'compose'; id: string | null } | null;

const DRAFT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function paneOf(query: LocationQuery): InboxPane {
  const compose = query.compose;
  if (compose === 'new') return { kind: 'compose', id: null };
  if (typeof compose === 'string' && DRAFT_ID.test(compose)) return { kind: 'compose', id: compose };
  const id = query.conversation;
  return typeof id === 'string' && id ? { kind: 'conversation', id } : null;
}

function withoutPane(query: LocationQuery): LocationQuery {
  const rest = { ...query };
  delete rest.conversation;
  delete rest.compose;
  return rest;
}

export function useInboxPane() {
  const route = useRoute();
  const router = useRouter();
  /** This page added the step of what is open: closing it takes the step back. */
  let pushed = false;

  // Ionic keeps the inbox mounted under another screen: only the inbox's own address says what it has open.
  const own = route.path;
  const said = computed(() => (route.path === own ? JSON.stringify(paneOf(route.query)) : null));
  const pane = shallowRef(paneOf(route.query));
  watch(said, (now) => {
    if (now === null) return;
    pane.value = JSON.parse(now) as InboxPane;
    if (!pane.value) pushed = false;
  });

  async function show(over: LocationQueryRaw): Promise<void> {
    // Asked from another screen of the Hub (an «Undo» of the inbox), it opens in the inbox.
    if (route.path !== own) {
      await router.push({ path: own, query: over });
      pushed = true;
      return;
    }
    const to = { query: { ...withoutPane(route.query), ...over }, hash: route.hash };
    if (pane.value) {
      await router.replace(to);
      return;
    }
    await router.push(to);
    pushed = true;
  }

  /** The new email open here is now the draft `id`. Kept once the person is on another screen, it leaves them there. */
  async function nameDraft(id: string): Promise<void> {
    if (route.path === own) await show({ compose: id });
  }

  async function close(): Promise<void> {
    await closeAddressWindow(router, ['conversation', 'compose'], pushed);
  }

  return {
    pane,
    openConversation: (id: string) => show({ conversation: id }),
    compose: (draftId?: string | null) => show({ compose: draftId ?? 'new' }),
    nameDraft,
    close,
  };
}
