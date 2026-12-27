import { AppPage, useUnsavedScreen } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountInShell, settle } from '../__tests__/mount-in-shell';
import { OWNER } from '../__tests__/mount-base';
import { pageEnters, pageLeaving, pageLeft } from '../__tests__/page-view';
import { onLeftUnsaved } from './left-unsaved';

/** A page at `/note/1` with one change it asks about before it is left, and how many times it let go of it. */
async function notePage(stays?: (path: string) => boolean) {
  const changed = ref(false);
  const released = ref(0);
  const Page = defineComponent({
    setup() {
      useUnsavedScreen(changed);
      onLeftUnsaved(() => (released.value += 1), stays);
      return () => h(AppPage, { title: 'Note' }, () => h('p', 'note'));
    },
  });
  const m = await mountInShell(Page, {}, { path: '/note/1', session: OWNER, messages: { en: {}, es: {} } });
  async function leaveFor(path: string): Promise<void> {
    await m.router.push(path);
    pageLeaving(m.wrapper);
    pageLeft(m.wrapper);
    await settle();
  }
  /** A navigation from the screen on top: Ionic tells this page, left under it, nothing. */
  async function onTopTo(path: string): Promise<void> {
    await m.router.push(path);
    await settle();
  }
  async function backOnView(path: string): Promise<void> {
    await m.router.push(path);
    pageEnters(m.wrapper);
    await settle();
  }
  return { router: m.router, changed, released, leaveFor, onTopTo, backOnView };
}

const anotherNote = (path: string) => path.startsWith('/note/');

describe('onLeftUnsaved', () => {
  it('lets go of what a part of the page held once the page left with it: leaving asked and it was discarded', async () => {
    const page = await notePage();
    page.changed.value = true;
    await page.leaveFor('/tax/settings');
    expect(page.released.value).toBe(1);
  });

  it('lets go of nothing when the page left with nothing to ask about', async () => {
    const page = await notePage();
    await page.leaveFor('/tax/settings');
    expect(page.released.value).toBe(0);
  });

  it('keeps what it held when what opened over it is one it stays for: another record of the same screen asks nothing', async () => {
    const page = await notePage((path) => path.startsWith('/note/'));
    page.changed.value = true;
    await page.leaveFor('/note/2');
    expect(page.released.value).toBe(0);
    await page.leaveFor('/tax/settings');
    expect(page.released.value).toBe(1);
  });

  it('lets go of what it held under another record once a way out of the screen ends: the screen asked and it was discarded', async () => {
    const page = await notePage(anotherNote);
    page.changed.value = true;
    await page.leaveFor('/note/2');
    await page.onTopTo('/note/3');
    expect(page.released.value, 'still among the records of its screen').toBe(0);
    await page.onTopTo('/tax/settings');
    expect(page.released.value).toBe(1);
    await page.onTopTo('/sale/pos');
    expect(page.released.value, 'once').toBe(1);
  });

  it('keeps what it held under another record when the way out did not end: «Keep editing» stops it', async () => {
    const page = await notePage(anotherNote);
    page.changed.value = true;
    await page.leaveFor('/note/2');
    page.router.beforeEach((to) => to.path !== '/tax/settings');
    await page.onTopTo('/tax/settings');
    expect(page.released.value).toBe(0);
  });

  it('lets go of nothing under another record once its changes were saved', async () => {
    const page = await notePage(anotherNote);
    page.changed.value = true;
    await page.leaveFor('/note/2');
    page.changed.value = false;
    await page.onTopTo('/tax/settings');
    expect(page.released.value).toBe(0);
  });

  it('back on view, it is no longer under another record: leaving it lets go once', async () => {
    const page = await notePage(anotherNote);
    page.changed.value = true;
    await page.leaveFor('/note/2');
    await page.backOnView('/note/1');
    await page.leaveFor('/tax/settings');
    expect(page.released.value).toBe(1);
  });

  it('lets go each time it is left with changes: back on view and changed again, leaving again lets go again', async () => {
    const page = await notePage();
    page.changed.value = true;
    await page.leaveFor('/tax/settings');
    await page.backOnView('/note/1');
    await page.leaveFor('/tax/settings');
    expect(page.released.value).toBe(2);
  });
});
