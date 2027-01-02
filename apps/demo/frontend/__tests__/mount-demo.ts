// Test helper of the demo's pages and components: `mountInShell` with the demo catalogues, the items, its people and
// a test double of ion-alert. Pages are mounted as the shell would.
import type { SessionMe } from '@erplora/ui/shell';
import { type Component, defineComponent, h } from 'vue';

import { appMount, type AppMountOptions, signedIn } from '../../../../base/frontend/__tests__/mount-app';
import en from '../locale/en.json';
import es from '../locale/es.json';

/** `ion-alert` presents itself only in a real browser: the stub exposes what it would show. */
export const AlertStub = defineComponent({
  name: 'IonAlert',
  props: { isOpen: Boolean, header: { type: String, default: undefined }, buttons: { type: Array, default: () => [] } },
  emits: ['didDismiss'],
  setup(props) {
    return () => (props.isOpen ? h('div', { 'data-testid': 'alert' }, props.header) : null);
  },
});

export const MANAGER = signedIn('demo', ['demo.view', 'demo.manage']);

export const EMPLOYEE: SessionMe = { ...MANAGER, permissions: ['demo.view'] };

const mount = appMount({ path: '/demo/items', session: MANAGER, messages: { en, es } });

export async function mountDemo(component: Component, options: AppMountOptions = {}) {
  const mounted = await mount(component, { ...options, stubs: { IonAlert: AlertStub, ...options.stubs } });
  return { ...mounted, result: mounted.resultOn };
}

export type { AppMountOptions as MountOptions };
export * from '../../../../base/frontend/__tests__/mount-in-shell';
