// Test helper of the till's customer search (CustomerSearch): a host that follows its `v-model` and
// `v-model:open`, its controls by test id, typing as Ionic does and the live list's answers.
import type { SessionMe } from '@erplora/ui/shell';
import { afterEach, beforeAll, beforeEach, expect, vi } from 'vitest';
import { defineComponent, h, ref, render } from 'vue';

import CustomerSearch, { type CustomerSnapshot } from '../components/CustomerSearch.vue';
import { customerRow, pageOf } from './fixtures';
import { flush, mountCustomer } from './mount-customer';

/**
 * No timer may outlive a test: Vitest tears the page's window down at the end of the file, and a timer
 * still armed then (Ionic's searchbar arms one for 300 ms when it loads) fires into a missing
 * `requestAnimationFrame`: an «Unhandled error» and exit 1 with every test green. Fake timeouts that follow
 * the real clock (the harness's flush() still runs) let each test's end count them.
 */
export function guardTimers(): void {
  beforeAll(() => {
    // Vue arms a one-off 3 s timer (its devtools hook) the first time it renders: armed here, on the real
    // clock, it is not a test's.
    render(null, document.createElement('div'));
  });
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true, advanceTimeDelta: 1 });
  });
  afterEach(async () => {
    try {
      document.body.innerHTML = '';
      // What was taken off the page before it loaded arms its timer in the next frames: let them run first.
      await flush();
      expect(vi.getTimerCount(), 'timers still armed when the test ends').toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
}

/** Waits until Ionic has loaded every component on the page (Stencil marks each one `hydrated`), as a
 *  browser paints a screen before anyone taps it: a component taken off the page before it loads finishes
 *  loading off it, and the timer it arms then (the searchbar's) is never cleared. */
async function loaded(): Promise<void> {
  const loading = () =>
    [...document.querySelectorAll('*')].filter(
      (el) => el.localName.startsWith('ion-') && customElements.get(el.localName) && !el.classList.contains('hydrated'),
    );
  for (let frame = 0; frame < 10 && loading().length; frame++) await new Promise(requestAnimationFrame);
  expect(loading().map((el) => el.localName), 'Ionic components still loading').toEqual([]);
}

export async function mountSearch(initial: CustomerSnapshot | null = null, session?: SessionMe, open = false) {
  const value = ref<CustomerSnapshot | null>(initial);
  const isOpen = ref(open);
  const Host = defineComponent({
    setup: () => () =>
      h(CustomerSearch, {
        modelValue: value.value,
        'onUpdate:modelValue': (v: CustomerSnapshot | null) => (value.value = v),
        open: isOpen.value,
        'onUpdate:open': (v: boolean) => (isOpen.value = v),
      }),
  });
  const m = await mountCustomer(Host, { attachTo: document.body, session });
  await loaded();
  const el = <T extends HTMLElement = HTMLElement & { value?: string; disabled?: boolean; errorText?: string }>(id: string) =>
    document.querySelector<T>(`[data-testid="${id}"]`);
  const click = async (id: string) => {
    el(id)!.click();
    await flush();
  };
  async function type(id: string, text: string) {
    const input = el(id)!;
    input.value = text;
    input.dispatchEvent(new CustomEvent('ionInput', { detail: { value: text } }));
    await flush();
  }
  async function results(rows = [customerRow('c1', 'Ana García'), customerRow('c2', 'Luis')]) {
    const call = await m.live();
    await m.result(call, 'customer.customer.list', pageOf(rows));
    return call;
  }
  /** The ids of the cards on screen once the first 20 by name, with nothing searched, answer `rows`. */
  async function firstCards(rows: ReturnType<typeof customerRow>[]) {
    await m.result(await m.live(), 'customer.customer.list', pageOf(rows), 2, { limit: 20, sort: 'name' });
    return [...document.querySelectorAll('[data-testid^="customer-picker-result-"]')].map((row) => row.getAttribute('data-testid'));
  }
  /** «+ New customer “Marta”» opened from an empty search, with `phone` typed. */
  async function quickAdd(phone: string) {
    await results([]);
    await type('customer-picker-search', 'Marta');
    await click('customer-search-quick-add');
    await type('customer-search-quick-phone', phone);
  }
  /** The sale is charged, so it lets its customer go, and the next sale opens the search. */
  async function nextSale() {
    expect(isOpen.value, 'the search closed with the customer assigned').toBe(false);
    value.value = null;
    isOpen.value = true;
    await flush();
  }
  return { ...m, value, isOpen, el, click, type, results, firstCards, quickAdd, nextSale };
}
