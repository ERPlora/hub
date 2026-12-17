// A window or a pane the address opens over a screen with parameters of its own (`?conversation=<id>`, `?chat=`): opening
// it is a step of the history that Back undoes, and its own close button goes back when the entry behind is that screen
// without it (also after a reload) or otherwise puts that screen in its place (a link, a reload, the screen changed
// since).
import type { LocationQuery, Router } from 'vue-router';

function without(query: LocationQuery, params: readonly string[]): LocationQuery {
  const rest = { ...query };
  for (const param of params) delete rest[param];
  return rest;
}

const asText = (query: LocationQuery) =>
  JSON.stringify(
    Object.entries(query)
      .map(([name, value]) => [name, Array.isArray(value) ? value : [value]])
      .sort(([a], [b]) => String(a).localeCompare(String(b))),
  );

/** The entry behind this one is `screen`; a history that does not say what is behind (not the browser's) has it when
 *  the page added the step. */
function screenBehind(router: Router, screen: { path: string; query: LocationQuery }, pushed: boolean): boolean {
  const back = (router.options.history.state as { back?: unknown } | null)?.back;
  if (typeof back !== 'string') return pushed;
  const behind = router.resolve(back);
  return behind.path === screen.path && asText(behind.query) === asText(screen.query);
}

/** Closes what `params` of the address open over the screen in view; `pushed`: the page added that step. */
export async function closeAddressWindow(router: Router, params: readonly string[], pushed = false): Promise<void> {
  const { path, query, hash } = router.currentRoute.value;
  const screen = { path, query: without(query, params) };
  if (screenBehind(router, screen, pushed)) {
    router.back();
    return;
  }
  await router.replace({ query: screen.query, hash });
}
