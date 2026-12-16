// A window the address opens with a parameter of its own over a screen (the conversation over the list, the topbar's chat
// window over any screen): its own close button goes back when the entry behind is that screen without it, as when
// opening it added the step, also after a reload; otherwise it puts that screen in its place.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserAt } from '../__tests__/browser-history';
import { closeDialog } from './address-dialog';

const settle = () => new Promise((resolve) => setTimeout(resolve));

afterEach(() => vi.restoreAllMocks());

describe('closeDialog', () => {
  it('goes back to the screen behind it, without the window’s parameter', async () => {
    const { router, back } = await browserAt('/sale/pos?view=open', '/sale/pos?view=open&chat=c1');
    const replace = vi.spyOn(router, 'replace');
    closeDialog(router, 'chat');
    await settle();
    expect(back).toHaveBeenCalledTimes(1);
    expect(replace).not.toHaveBeenCalled();
  });

  it('opened from a link or another screen, puts the screen without it in its place, its hash kept', async () => {
    const { router, back } = await browserAt('/home', '/sale/pos?view=open&chat=c1#till');
    closeDialog(router, 'chat');
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/sale/pos?view=open#till');
  });

  it('behind it the same screen in another state is not that screen: it is put in its place', async () => {
    const { router, back } = await browserAt('/sale/pos?view=closed', '/sale/pos?view=open&chat=');
    closeDialog(router, 'chat');
    await settle();
    expect(back).not.toHaveBeenCalled();
    expect(router.currentRoute.value.fullPath).toBe('/sale/pos?view=open');
  });
});
