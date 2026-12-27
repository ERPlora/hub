// The components an app gives base to mount where it says: a panel of the Home with a `component` of its own and a
// card of System › «Usage and plan»; and the one an app mounts from another that its `requires` do not let it import,
// found by name as that app's operations are. Each is one of `apps/<app>/frontend/components/<name>.vue`, named by its file, and
// loads on demand in its own chunk; a name its app does not have gives none (a path never names one: the glob's keys
// are the files themselves), and whoever asked says so. Every component a screen loads on demand is made here
// (`on-demand-pieces.test.ts`): after a deploy its old file is gone, and the page loads again with the new version.
import { isViewLoadError, reloadAfresh } from '@erplora/ui/shell';
import { type Component, defineAsyncComponent } from 'vue';

export type ComponentLoader = () => Promise<{ default: Component }>;

/** Loads the page again, with what the server has now, once it answers (true); false while nothing answers. */
export type LoadAgain = () => Promise<boolean>;

/** Hears why a piece's code did not arrive, with how to load the page again for it (a «Retry»). */
export type PieceFailed = (error: unknown, loadAgain: LoadAgain) => void;

/** Every app's components, loaded on demand. */
const COMPONENTS = import.meta.glob<{ default: Component }>('../../../apps/*/frontend/components/*.vue');

export function appComponent(app: string, name: string): ComponentLoader | undefined {
  return COMPONENTS[`../../../apps/${app}/frontend/components/${name}.vue`];
}

/** What each loader brought once `preloaded` waited for it. */
const arrived = new WeakMap<ComponentLoader, Component>();

/** Loads what `loader` brings and keeps it, so `loadedComponent` hands the component itself, painted in the same render
 *  as the screen around it: another `import()` of a module already here resolves in a later task, which on a busy page
 *  came after the screen's live stream had opened. */
export function preloaded(loader: ComponentLoader): Promise<void> {
  return loader().then((module) => {
    arrived.set(loader, module.default);
  });
}

/** The files that already loaded the page again in this tab, by the browser's words for each. */
const LOADED_AGAIN_FOR = 'erplora:piece-loaded-page-again';

/** Loads the page again for the file `error` names, once per file in this tab (true): a deploy gives the file another
 *  name, so the same one still missing in the page loaded again would load it over and over. False when it already
 *  did for that file, or while the server does not answer. */
async function loadedAgainOnce(error: Error): Promise<boolean> {
  const before: string[] = JSON.parse(sessionStorage.getItem(LOADED_AGAIN_FOR) ?? '[]');
  if (before.includes(error.message)) return false;
  sessionStorage.setItem(LOADED_AGAIN_FOR, JSON.stringify([...before, error.message]));
  if (await reloadAfresh(error)) return true;
  sessionStorage.setItem(LOADED_AGAIN_FOR, JSON.stringify(before));
  return false;
}

/** What `loader` brings: the component itself once `preloaded` has it, else one that loads once it renders; none without
 *  a loader (its app has no such component). When its file is gone after a deploy (a 404), the page loads again with
 *  the new version once the server answers for that file, once per file. Otherwise, when the code does not arrive,
 *  `failed` hears why and it renders nothing. */
export function loadedComponent(loader: ComponentLoader, failed: PieceFailed): Component;
export function loadedComponent(loader: ComponentLoader | undefined, failed: PieceFailed): Component | null;
export function loadedComponent(loader: ComponentLoader | undefined, failed: PieceFailed): Component | null {
  if (!loader) return null;
  const ready = arrived.get(loader);
  if (ready) return ready;
  return defineAsyncComponent({
    loader: () => loader().then((module) => module.default),
    onError(error, _retry, fail) {
      void (async () => {
        if (isViewLoadError(error) && (await loadedAgainOnce(error))) return;
        failed(error, () => reloadAfresh(error));
        fail();
      })();
    },
  });
}
