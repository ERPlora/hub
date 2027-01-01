// A FormModal window open in a test, whichever app's it is, and the answers and calls of its fake API.
import { type Component, defineComponent, h, ref } from 'vue';

import { type ApiCall, flush } from '../../../packages/ui/src/sdk/__tests__/live-harness';

/** A JSON answer of the fake API. */
export const json = (data: unknown, status = 200): Response => Response.json(data, { status });

/** What the page sent in a call: its path and its body (POST) or query (GET). */
export function sent(call: ApiCall): { path: string; body: unknown; query: Record<string, string> } {
  const url = new URL(call.url, 'http://a.localhost');
  const body = typeof call.init.body === 'string' ? JSON.parse(call.init.body) : undefined;
  return { path: url.pathname, body, query: Object.fromEntries(url.searchParams) };
}

/** A control of a window, as Ionic Vue sets it. */
export type Control = HTMLElement & { value?: unknown; disabled?: boolean; errorText?: string; checked?: boolean };

export interface WindowOptions {
  props: Record<string, unknown>;
  testid: string;
  locale?: 'en' | 'es';
}

type Mount<Mounted> = (component: Component, options: { attachTo: HTMLElement; locale?: 'en' | 'es' }) => Promise<Mounted>;

/** A FormModal window with its `props`, mounted by the app's `mount` in a host that follows its `open`: its controls by
 *  test id, typing as Ionic does and pressing its `<testid>-submit`. */
export async function openWindow<Mounted extends object>(mount: Mount<Mounted>, component: Component, options: WindowOptions) {
  const open = ref(true);
  const Host = defineComponent({ setup: () => () => h(component, { ...options.props, open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v) }) });
  const mounted = await mount(Host, { attachTo: document.body, locale: options.locale });
  await flush();
  const el = (id: string) => document.querySelector(`[data-testid="${id}"]`) as Control;
  async function type(id: string, value: string) {
    el(id).value = value;
    el(id).dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
    await flush();
  }
  async function save() {
    el(`${options.testid}-submit`).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await flush();
  }
  return { ...mounted, open, el, type, save };
}
