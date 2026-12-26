import { AppPage, useUnsavedScreen } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';

import { mountInShell, settle } from '../__tests__/mount-in-shell';
import { OWNER } from '../__tests__/mount-base';
import { pageLeaving, pageLeft } from '../__tests__/page-view';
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
  return { changed, released, leaveFor };
}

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
});
