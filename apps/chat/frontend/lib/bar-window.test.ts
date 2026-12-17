// The topbar's chat window lives in the address of the screen in view (`?chat=`, or `?chat=<id>` on a conversation), so
// the bar's button, the bell and the device's notice all open it over that screen through `/chat/window`, Back closes
// it, a reload keeps it and the screen under it never changes. Picking a conversation or going back to the list stays the
// same step of the history, and so does opening it again over itself (another message's card, a device's notice).
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import type { Router } from 'vue-router';

import { browserAt, browserOn } from '../../../../base/frontend/__tests__/browser-history';
import routes from '../routes';
import { BAR_WINDOW_PATH, openBarWindow, useBarWindow } from './bar-window';

function barWindow(router: Router) {
  let got!: ReturnType<typeof useBarWindow>;
  mount(defineComponent({ setup: () => ((got = useBarWindow()), () => h('div')) }), { global: { plugins: [router] } });
  return got;
}

const settle = () => new Promise((resolve) => setTimeout(resolve));
const address = (router: Router) => router.currentRoute.value.fullPath;

afterEach(() => vi.restoreAllMocks());

describe('the topbar’s chat window', () => {
  it('is open on any screen whose address says so: on the list, or on the conversation it names', async () => {
    const { router } = await browserAt('/sale/pos');
    const window = barWindow(router);
    expect([window.open.value, window.picked.value]).toEqual([false, '']);
    await router.push('/sale/pos?chat=');
    expect([window.open.value, window.picked.value]).toEqual([true, '']);
    await router.push('/customer/customers?search=ana&chat=c1');
    expect([window.open.value, window.picked.value]).toEqual([true, 'c1']);
  });

  it('the bar’s button asks for it at the address that opens it over the screen in view', async () => {
    const { router } = await browserAt('/sale/pos');
    const push = vi.spyOn(router, 'push').mockResolvedValue(undefined);
    openBarWindow(router);
    expect(push).toHaveBeenCalledWith(BAR_WINDOW_PATH);
  });

  it('picking a conversation and going back to the list keep the same step, and the screen’s own address', async () => {
    const { router } = await browserAt('/sale/pos?view=open&chat=#till');
    const push = vi.spyOn(router, 'push');
    const window = barWindow(router);
    window.pick('c1');
    await settle();
    expect(address(router)).toBe('/sale/pos?view=open&chat=c1#till');
    window.back();
    await settle();
    expect(address(router)).toBe('/sale/pos?view=open&chat=#till');
    expect(push).not.toHaveBeenCalled();
  });

  it('opened again over itself, it keeps one step: closed, the browser’s Back does not open it again', async () => {
    const { router, back } = await browserOn(routes, '/home', '/sale/pos');
    back.mockRestore();
    const window = barWindow(router);
    await router.push(`${BAR_WINDOW_PATH}?conversation=y`);
    await router.push(`${BAR_WINDOW_PATH}?conversation=z`);
    expect(address(router)).toBe('/sale/pos?chat=z');
    window.close();
    await vi.waitFor(() => expect(address(router)).toBe('/sale/pos'));
    router.back();
    await vi.waitFor(() => expect(address(router)).toBe('/home'));
    expect(window.open.value).toBe(false);
  });

  it('closing it goes back to the screen behind it', async () => {
    const { router, back } = await browserAt('/sale/pos', '/sale/pos?chat=c1');
    barWindow(router).close();
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
  });

  it('closing it once the address no longer opens it (Back, another screen) does nothing more', async () => {
    const { router, back } = await browserAt('/sale/pos?chat=', '/customer/customers/1');
    const replace = vi.spyOn(router, 'replace');
    barWindow(router).close();
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });
});
