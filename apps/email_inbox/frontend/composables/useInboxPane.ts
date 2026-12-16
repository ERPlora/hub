// What the inbox has open beside its list, kept in the address: a conversation (`?conversation=<id>`) or a new email
// (`?compose=new`, or its draft's id once it is kept). Opening one over the list is a step of the history, which the browser's or the system's Back
// undoes; another one over it takes that step; closing it with its own button goes back to the list instead of adding a
// step, or puts the list's address in its place when the entry behind is not that list (a link, a reload, filters
// changed since).
import { computed, shallowRef, watch } from 'vue';
import { type LocationQuery, type LocationQueryRaw, type Router, useRoute, useRouter } from 'vue-router';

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

const asText = (query: LocationQuery) =>
  JSON.stringify(
    Object.entries(query)
      .map(([name, value]) => [name, Array.isArray(value) ? value : [value]])
      .sort(([a], [b]) => String(a).localeCompare(String(b))),
  );

/** The entry behind this one is the list as it is now, without anything open; a history that does not say what is
 *  behind (not the browser's) has it when this page added the step. */
function listBehind(router: Router, list: { path: string; query: LocationQuery }, pushed: boolean): boolean {
  const back = (router.options.history.state as { back?: unknown } | null)?.back;
  if (typeof back !== 'string') return pushed;
  const behind = router.resolve(back);
  return behind.path === list.path && asText(behind.query) === asText(list.query);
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

  async function close(): Promise<void> {
    const list = withoutPane(route.query);
    if (listBehind(router, { path: route.path, query: list }, pushed)) {
      router.back();
      return;
    }
    await router.replace({ query: list, hash: route.hash });
  }

  return {
    pane,
    openConversation: (id: string) => show({ conversation: id }),
    compose: (draftId?: string | null) => show({ compose: draftId ?? 'new' }),
    close,
  };
}
