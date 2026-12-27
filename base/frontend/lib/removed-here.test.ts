import { useLive } from '@erplora/ui/sdk';
import { describe, expect, it, vi } from 'vitest';
import { createApp, h, ref } from 'vue';
import { createMemoryHistory, createRouter, type Router } from 'vue-router';

import { browserAt } from '../__tests__/browser-history';
import { BYE, errorFrame, flush, mountInShell } from '../__tests__/mount-in-shell';
import { useRemovedHere, useRemovedPage } from './removed-here';

/** A sheet that follows `record` live and may be asked to remove it. */
function sheet() {
  const record = ref('t1');
  const asking = ref(false);
  const here = useRemovedHere(() => record.value, () => asking.value);
  return { record, asking, here };
}

/** The page of the list `l1` of Price lists, on `router`. */
function listPage(router: Router, asking: () => boolean = () => false) {
  const app = createApp({});
  app.use(router);
  return app.runWithContext(() => useRemovedPage('/pricing/lists', () => 'l1', asking));
}

/** The page of the list `l1`, opened by its link: nothing of its list is below it. */
async function page() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:path(.*)*', component: { template: '<div />' } }] });
  await router.push('/pricing/lists/l1');
  const replace = vi.spyOn(router, 'replace');
  const asking = ref(false);
  const here = listPage(router, () => asking.value);
  return { router, replace, asking, here };
}

describe('useRemovedHere', () => {
  it('is not removing anything until the screen asks to remove its record', () => {
    expect(sheet().here.removingHere.value).toBe(false);
  });

  it('is removing while the screen says so, and stops if the removal is given up', () => {
    const { here, asking } = sheet();
    asking.value = true;
    expect(here.removingHere.value).toBe(true);
    asking.value = false;
    expect(here.removingHere.value).toBe(false);
  });

  it('is removing while a removal the screen runs is on its way, and once it went through, while it follows that record', async () => {
    const { here } = sheet();
    let answer!: () => void;
    const running = here.removing(() => new Promise<void>((resolve) => (answer = resolve)));
    expect(here.removingHere.value).toBe(true);
    answer();
    await running;
    expect(here.removingHere.value).toBe(true);
  });

  it('a refused removal gives its refusal back and stops removing', async () => {
    const { here } = sheet();
    const refusal = new Error('This task does not exist.');
    await expect(here.removing(() => Promise.reject(refusal))).rejects.toBe(refusal);
    expect(here.removingHere.value).toBe(false);
  });

  it('a sheet that goes on to another record after removing one is not removing that one: its absence is news', async () => {
    const { here, record } = sheet();
    await here.removing(() => Promise.resolve());
    record.value = 't0';
    expect(here.removingHere.value).toBe(false);
  });
});

describe('useRemovedPage', () => {
  it('opened by its link, goes to the list in place of the record, and stays removing on the way', async () => {
    const { here, asking, replace, router } = await page();
    asking.value = true;
    await here.backToList();
    asking.value = false;
    expect(replace).toHaveBeenCalledWith('/pricing/lists');
    expect(router.currentRoute.value.path).toBe('/pricing/lists');
    expect(here.removingHere.value).toBe(true);
  });

  it('runs a removal the page sends as the sheet does', async () => {
    const { here } = await page();
    await here.removing(() => Promise.resolve());
    expect(here.removingHere.value).toBe(true);
  });
});

// The list the record was opened from keeps its search, filters, period and page in its address (`list-as-left.ts`).
describe('useRemovedPage: back to the list as it was left', () => {
  it('opened from the list, goes back to it with its search, filters and page, and stays removing on the way', async () => {
    const { router } = await browserAt('/pricing/lists?search=vip&active=yes&page=2', '/pricing/lists/l1');
    const here = listPage(router);
    await here.backToList();
    expect(router.currentRoute.value.fullPath).toBe('/pricing/lists?search=vip&active=yes&page=2');
    expect(here.removingHere.value).toBe(true);
  });
});

// What the screen shows of its record in components of its own follows it live by itself, and hears that it is gone too.
describe('useRemovedHere: the live parts under the screen', () => {
  const HISTORY = 'customer.consent.history';
  const Part = {
    props: { of: { type: String, required: true as const } },
    setup(props: { of: string }) {
      const { data, error, status } = useLive(HISTORY, () => ({ customer_id: props.of, limit: 50 }));
      const said = () => (error.value ? `failed: ${error.value.code}` : data.value ? 'shown' : 'loading');
      return () => h('p', status.value === 'reconnecting' ? `${said()}, reconnecting` : said());
    },
  };

  async function screenWithAPart() {
    const record = ref('c1');
    let here!: ReturnType<typeof useRemovedHere>;
    const Screen = {
      setup() {
        here = useRemovedHere(() => record.value);
        return () => h('div', [h(Part, { of: record.value })]);
      },
    };
    const session = { user: { id: 'u1', label: 'Ana' }, permissions: [], menu: [], apps: [], language: 'en' };
    const m = await mountInShell(Screen, {}, { path: '/', session, messages: { en: {}, es: {} } });
    await m.live();
    await m.result(HISTORY, { rows: [], total: 0 });
    const fails = async () => {
      m.net.lastStream().push(errorFrame(m.subId(HISTORY), 'not_found'));
      await flush();
    };
    return { ...m, record, here, fails, says: () => m.wrapper.text() };
  }

  it('say their failures while nothing is being removed', async () => {
    const s = await screenWithAPart();
    await s.fails();
    expect(s.says()).toBe('failed: not_found');
  });

  it('keep what they show while the screen removes its record, and once it did', async () => {
    const s = await screenWithAPart();
    let answer!: () => void;
    const running = s.here.removing(() => new Promise<void>((resolve) => (answer = resolve)));
    await s.fails();
    expect(s.says()).toBe('shown');
    answer();
    await running;
    await flush();
    expect(s.says()).toBe('shown');
  });

  it('still say that the connection dropped while the screen removes its record', async () => {
    const s = await screenWithAPart();
    const running = s.here.removing(() => new Promise<void>(() => undefined));
    s.net.lastStream().push(BYE);
    await flush();
    expect(s.says()).toBe('shown, reconnecting');
    void running;
  });

  it('say the failure they kept when the removal is refused, unless a result came after it', async () => {
    const refused = async (s: Awaited<ReturnType<typeof screenWithAPart>>, meanwhile: () => Promise<void>) => {
      let refuse!: (reason: Error) => void;
      const running = s.here.removing(() => new Promise<void>((_, reject) => (refuse = reject)));
      await meanwhile();
      refuse(new Error('Not now.'));
      await expect(running).rejects.toThrow('Not now.');
      await flush();
      return s.says();
    };
    const s = await screenWithAPart();
    expect(await refused(s, s.fails)).toBe('failed: not_found');
    const back = await screenWithAPart();
    const failsAndComesBack = async () => {
      await back.fails();
      await back.result(HISTORY, { rows: [], total: 0 }, {}, 2);
    };
    expect(await refused(back, failsAndComesBack)).toBe('shown');
  });

  it('do not carry the failure of the removed record to the one the sheet goes on to', async () => {
    const s = await screenWithAPart();
    const removal = s.here.removing(() => Promise.resolve());
    await s.fails();
    await removal;
    s.record.value = 'c0';
    await flush();
    expect(s.says()).toBe('shown');
    await s.reopen();
    await s.fails();
    expect(s.says()).toBe('failed: not_found');
  });
});
