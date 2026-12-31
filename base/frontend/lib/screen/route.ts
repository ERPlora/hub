// Goes to a screen of the app as its menu or a link does: through its router, whose guards and «unsaved changes»
// question run as always. Never an address outside the app: one slash first, and not `//` or `/\`, which a browser takes
// as another site.
import { isNavigationFailure, NavigationFailureType, type Router } from 'vue-router';

const INSIDE = /^\/(?![/\\])/;

/** The page of a location, without a final slash: `/a/` and `/a` are the same screen. */
const pageOf = ({ path }: { path: string }): string => path.replace(/\/$/, '');

/** A location as the router writes it, without a final slash. */
const bare = ({ path, fullPath }: { path: string; fullPath: string }): string => pageOf({ path }) + fullPath.slice(path.length);

/** Whether `route` is the screen the app has open now. */
export function isOpen(router: Router, route: unknown): boolean {
  return typeof route === 'string' && INSIDE.test(route) && bare(router.resolve(route)) === bare(router.currentRoute.value);
}

/** Goes to `route`; whether the app went to another page, which Ionic brings in: another query of the page open stays
 *  in it. */
export async function goTo(router: Router, route: unknown): Promise<boolean> {
  if (typeof route !== 'string' || !INSIDE.test(route)) throw new Error('Give a route of this app, starting with one «/».');
  if (!router.resolve(route).matched.length) throw new Error(`No screen of the app is at «${route}».`);
  const from = pageOf(router.currentRoute.value);
  const failure = await router.push(route);
  if (isNavigationFailure(failure) && !isNavigationFailure(failure, NavigationFailureType.duplicated)) {
    throw new Error('The app stayed on this screen: the person kept it, or it may not be opened now.');
  }
  return pageOf(router.currentRoute.value) !== from;
}
