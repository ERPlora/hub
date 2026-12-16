// The conversation open over the list, kept in the address (`?conversation=<id>`): the bell, the device's notice and the
// team's email link to it. Opening it adds a step to the history that Back undoes; its own close button goes back to the
// list when the list is the entry behind (also after a reload) and otherwise puts the list in its place.
import { computed } from 'vue';
import { type LocationQuery, type Router, useRoute, useRouter } from 'vue-router';

const PARAM = 'conversation';

function withoutConversation(query: LocationQuery): LocationQuery {
  const rest = { ...query };
  delete rest[PARAM];
  return rest;
}

function sameQuery(a: LocationQuery, b: LocationQuery): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...keys].every((key) => JSON.stringify(a[key] ?? null) === JSON.stringify(b[key] ?? null));
}

/** Whether the entry behind this one is `path` with `query`. */
function behindIs(router: Router, path: string, query: LocationQuery): boolean {
  const back = (router.options.history.state as { back?: unknown }).back;
  if (typeof back !== 'string') return false;
  const behind = router.resolve(back);
  return behind.path === path && sameQuery(behind.query, query);
}

export function useOpenConversation() {
  const route = useRoute();
  const router = useRouter();
  // Ionic keeps a screen mounted under the next one: only its own address opens a conversation.
  const ownPath = route.path;
  const openId = computed(() => (route.path === ownPath && typeof route.query[PARAM] === 'string' ? route.query[PARAM] : ''));

  function open(id: string): void {
    if (id === openId.value) return;
    const to = { query: { ...route.query, [PARAM]: id }, hash: route.hash };
    void (openId.value ? router.replace(to) : router.push(to));
  }

  function close(): void {
    if (!openId.value) return;
    const list = withoutConversation(route.query);
    if (behindIs(router, route.path, list)) router.back();
    else void router.replace({ query: list, hash: route.hash });
  }

  return { openId, open, close };
}
