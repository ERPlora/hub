// A window the address opens with a parameter of its own over a screen: opening it adds a step to the history that Back
// undoes, and its own close button goes back when the entry behind is that screen without it (also after a reload) or
// otherwise puts that screen in its place.
import type { LocationQuery, Router } from 'vue-router';

function withoutParam(query: LocationQuery, param: string): LocationQuery {
  const rest = { ...query };
  delete rest[param];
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

/** Closes the window `param` opens on the screen in view. */
export function closeDialog(router: Router, param: string): void {
  const { path, query, hash } = router.currentRoute.value;
  const screen = withoutParam(query, param);
  if (behindIs(router, path, screen)) router.back();
  else void router.replace({ query: screen, hash });
}
