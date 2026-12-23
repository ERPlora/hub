// The inbox's zones: the accounts at the side and the conversations taking the rest (one column on a phone, where the
// accounts are a selector above the list); with a conversation or the new email open, a third zone beside the list
// when the page is wide enough, and otherwise the whole page, with the list kept as it was under it; with no list to put
// it beside (no account the person sees), the whole page always.
import { mockResizeObserver } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, ref } from 'vue';

import { flush, mountInShell } from '../../../../base/frontend/__tests__/mount-in-shell';
import { ADMIN } from '../__tests__/mount-inbox';
import InboxLayout from './InboxLayout.vue';

afterEach(() => vi.unstubAllGlobals());

async function mountLayout(open: boolean, alone = false) {
  const observers = mockResizeObserver();
  const opened = ref(open);
  const m = await mountInShell(
    {
      render: () =>
        h(
          InboxLayout,
          { open: opened.value, alone },
          {
            accounts: () => h('p', { id: 'a' }, 'accounts'),
            default: () => h('p', { id: 'l' }, 'list'),
            pane: ({ wide }: { wide: boolean }) => h('p', { id: 'p', 'data-wide': String(wide) }, 'pane'),
          },
        ),
    },
    {},
    { path: '/', session: ADMIN, messages: { en: {}, es: {} } },
  );
  const layout = () => m.wrapper.find('[data-testid="email-inbox-layout"]');
  async function widthOf(width: number): Promise<void> {
    Object.defineProperty(layout().element, 'clientWidth', { configurable: true, get: () => width });
    observers.fire();
    await flush();
  }
  const shown = (selector: string) => (layout().find(selector).element as HTMLElement).style.display !== 'none';
  return { ...m, layout, widthOf, shown, opened };
}

describe('InboxLayout', () => {
  it('puts the accounts beside the conversations, in that order, with nothing open', async () => {
    const m = await mountLayout(false);
    await m.widthOf(1200);
    const layout = m.layout();
    expect(layout.classes()).toContain('page-fill');
    expect(layout.find('.ei-layout__side #a').exists()).toBe(true);
    expect(layout.find('.ei-layout__main #l').exists()).toBe(true);
    expect(layout.find('.ei-layout__main').classes()).toContain('page-fill');
    expect(layout.find('.ei-layout__pane').exists()).toBe(false);
    expect(layout.classes()).not.toContain('ei-layout--three');
  });

  it('opens a third zone beside the list in a wide page', async () => {
    const m = await mountLayout(true);
    await m.widthOf(1000);
    expect(m.layout().classes()).toContain('ei-layout--three');
    expect([m.shown('.ei-layout__side'), m.shown('.ei-layout__main')]).toEqual([true, true]);
    expect(m.layout().find('.ei-layout__pane #p').attributes('data-wide')).toBe('true');
  });

  it('gives the whole page to what is open in a narrower one, keeping the list mounted under it', async () => {
    const m = await mountLayout(true);
    await m.widthOf(999);
    expect(m.layout().classes()).toContain('ei-layout--page');
    expect([m.shown('.ei-layout__side'), m.shown('.ei-layout__main')]).toEqual([false, false]);
    expect(m.layout().find('.ei-layout__main #l').exists()).toBe(true);
    expect(m.layout().find('.ei-layout__pane #p').attributes('data-wide')).toBe('false');
  });

  it('gives the whole page to what is open with no list to put it beside, even in a wide page', async () => {
    const m = await mountLayout(true, true);
    await m.widthOf(1200);
    expect(m.layout().classes()).toContain('ei-layout--page');
    expect(m.layout().classes()).not.toContain('ei-layout--three');
    expect([m.layout().find('#a').exists(), m.layout().find('#l').exists()]).toEqual([false, false]);
    expect(m.layout().find('.ei-layout__pane #p').attributes('data-wide')).toBe('false');
  });

  it('keeps what is open in its place when the page narrows, as the assistant docks beside it', async () => {
    const m = await mountLayout(true);
    await m.widthOf(1200);
    const before = m.layout().find('#p').element;
    await m.widthOf(640);
    expect(m.layout().find('#p').element).toBe(before);
    m.opened.value = false;
    await flush();
    expect([m.shown('.ei-layout__side'), m.shown('.ei-layout__main')]).toEqual([true, true]);
  });
});
