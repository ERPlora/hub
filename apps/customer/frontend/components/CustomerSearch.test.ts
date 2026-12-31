// The till's customer search (WORKBOOK «Buscador de cliente del TPV»; CUSTOMER-F17, F18): a button
// «Assign customer» (or the chosen customer's name) opens a search by name, phone or email over the
// first 20 cards; a pick reads the whole card and hands the sale a COPY of its tax details; «+ New
// customer «…»» creates one with name and phone (or picks the live card that already has that phone)
// and assigns it; «Remove customer» leaves the sale without one. The sale owns the hole; this paints it.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, render } from 'vue';

import { customerRow, DETAIL, pageOf } from '../__tests__/fixtures';
import { EMPLOYEE, flush, json, mountCustomer, refusal, sent, VIEWER, WITHOUT_CONTACT } from '../__tests__/mount-customer';
import type { SessionMe } from '@erplora/ui/shell';
import CustomerPicker from './CustomerPicker.vue';
import CustomerSearch, { type CustomerSnapshot, personName, snapshotOf } from './CustomerSearch.vue';
import source from './CustomerSearch.vue?raw';

// No timer may outlive a test: Vitest tears the page's window down at the end of the file, and a timer
// still armed then (Ionic's searchbar arms one for 300 ms when it loads) fires into a missing
// `requestAnimationFrame`: an «Unhandled error» and exit 1 with every test green. Fake timeouts that follow
// the real clock (the harness's flush() still runs) let each test's end count them.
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

// DETAIL is Ana García of ACME: the document goes to the company, the screen names the person.
const SNAPSHOT: CustomerSnapshot = {
  customer_id: 'c1',
  customer_name: 'ACME',
  display_name: 'Ana García',
  customer_tax_id: '12345678Z',
  customer_address: 'Calle Mayor 1, 28001 Madrid, Spain',
  customer_country: 'ES',
};
const PHONE_INVALID = 'Not a valid phone of its country: check the digits or write it with its international prefix (+44…).';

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

async function setup(initial: CustomerSnapshot | null = null, session?: SessionMe, open = false) {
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
  /** «+ New customer “Marta”» opened from an empty search, with `phone` typed. */
  async function quickAdd(phone: string) {
    await results([]);
    await type('customer-picker-search', 'Marta');
    await click('customer-search-quick-add');
    await type('customer-search-quick-phone', phone);
  }
  return { ...m, value, isOpen, el, click, type, results, quickAdd };
}

describe('snapshotOf: the tax copy the sale keeps', () => {
  it('names the company as the fiscal recipient when the card has one, and keeps the person to show', () => {
    expect(snapshotOf(DETAIL, 'en')).toEqual(SNAPSHOT);
  });

  it('names the person when the card has no company', () => {
    expect(snapshotOf({ ...DETAIL, company_name: '  ' }, 'en')).toMatchObject({ customer_name: 'Ana García', display_name: 'Ana García' });
  });
});

describe('personName: the customer as the screens name her', () => {
  it('is the person, not the company the tax documents go to', () => {
    expect(personName(SNAPSHOT)).toBe('Ana García');
  });

  it('is the tax name of a snapshot kept before it named the person', () => {
    expect(personName({ ...SNAPSHOT, display_name: undefined })).toBe('ACME');
  });
});

/** The name a screen reader reads: Ionic hands the host's aria-label to its native button. */
const nameOf = (button: HTMLElement) => button.shadowRoot?.querySelector('button')?.getAttribute('aria-label') ?? button.getAttribute('aria-label');

describe('CustomerSearch: the button', () => {
  it('says «Assign customer» with no customer, and the customer\'s name once chosen', async () => {
    const none = await setup();
    expect(none.el('customer-search-trigger')!.textContent?.trim()).toBe('Assign customer');
    document.body.innerHTML = '';
    const chosen = await setup(SNAPSHOT);
    // The person, not the company the document goes to.
    expect(chosen.el('customer-search-trigger')!.textContent?.trim()).toBe('Ana García');
  });

  it('says what the screen that mounts it does with the customer, when it is not to assign them', async () => {
    const m = await mountCustomer(CustomerSearch, { attachTo: document.body, props: { modelValue: null, assignLabel: 'Link to a card' } });
    const trigger = m.wrapper.get<HTMLElement>('[data-testid="customer-search-trigger"]');
    expect(trigger.text()).toBe('Link to a card');
    expect(nameOf(trigger.element)).toBe('Link to a card');
  });

  it('keeps its name when a narrow bar shows only its icon: the text is a label of its own, and the button is named by it', async () => {
    const none = await setup();
    const trigger = none.el('customer-search-trigger')!;
    expect(trigger.querySelector('.customer-search__label')?.textContent?.trim()).toBe('Assign customer');
    expect(nameOf(trigger)).toBe('Assign customer');
    document.body.innerHTML = '';
    const chosen = await setup(SNAPSHOT);
    const named = chosen.el('customer-search-trigger')!;
    expect(named.querySelector('.customer-search__label')?.textContent?.trim()).toBe('Ana García');
    expect(nameOf(named)).toBe('Ana García');
  });

  it('says it opens a window, as a screen reader and the assistant read it', async () => {
    const s = await setup();
    const trigger = s.el('customer-search-trigger')!;
    expect(trigger.getAttribute('aria-haspopup') ?? trigger.shadowRoot?.querySelector('button')?.getAttribute('aria-haspopup')).toBe('dialog');
  });

  it('opens the search («Choose customer») over the first 20 cards; the sale can open it too', async () => {
    const s = await setup();
    expect(s.el('customer-search-modal')?.querySelector('[data-testid="customer-picker-search"]')).toBeFalsy();
    await s.click('customer-search-trigger');
    expect(s.isOpen.value).toBe(true);
    expect(s.el('customer-search-modal')!.getAttribute('aria-label')).toBe('Choose customer');
    await s.results();
    expect(s.params('customer.customer.list')).toEqual([{ limit: 20, sort: 'name' }]);
    document.body.innerHTML = '';
    const required = await setup(null, undefined, true);
    expect(required.el('customer-picker-search')).not.toBeNull();
  });
});

describe('CustomerSearch: assigning (F17)', () => {
  it('a pick reads the whole card and hands the sale a copy of its tax details, then closes', async () => {
    const s = await setup(null, undefined, true);
    await s.results();
    s.net.onApi(() => json(DETAIL));
    await s.click('customer-picker-result-c1');
    expect(sent(s.net.api[0])).toMatchObject({ path: '/api/customer/customers/detail', query: { id: 'c1' } });
    expect(s.value.value).toEqual(SNAPSHOT);
    expect(s.isOpen.value).toBe(false);
  });

  it('if the card cannot be read the customer is not assigned, and it says so', async () => {
    const s = await setup(null, undefined, true);
    await s.results();
    s.net.onApi(() => refusal(500, 'server_error', 'boom'));
    await s.click('customer-picker-result-c2');
    expect(s.value.value).toBeNull();
    expect(s.el('customer-search-error')!.textContent).toContain("Could not load Luis's tax details. Tap again to retry.");
    expect(s.isOpen.value).toBe(true);
    s.wrapper.findComponent(CustomerPicker).vm.$emit('update:term', 'ana');
    await flush();
    expect(s.el('customer-search-error')).toBeNull();
  });

  it('«Remove customer» leaves the sale without one', async () => {
    const s = await setup(SNAPSHOT, undefined, true);
    await s.click('customer-search-remove');
    expect(s.value.value).toBeNull();
    expect(s.isOpen.value).toBe(false);
  });

  it('tells the form around it that the customer changed, as a typed field does', async () => {
    const s = await setup(null, undefined, true);
    let heard = 0;
    s.el('customer-search-trigger')!.addEventListener('input', () => (heard += 1));
    await s.results();
    s.net.onApi(() => json(DETAIL));
    await s.click('customer-picker-result-c1');
    expect(heard).toBe(1);
    s.isOpen.value = true;
    await flush();
    await s.click('customer-search-remove');
    expect(heard).toBe(2);
  });

  it('marks the customer already chosen', async () => {
    const s = await setup(SNAPSHOT, undefined, true);
    await s.results();
    expect(s.el('customer-picker-result-c1')!.classList.contains('customer-picker__item--selected')).toBe(true);
  });
});

describe('CustomerSearch: «+ New customer» (F18)', () => {
  it('offers «+ New customer «…»» with what was typed: a phone goes to «Phone», anything else to «Name»', async () => {
    const s = await setup(null, undefined, true);
    await s.results([]);
    await s.type('customer-picker-search', '600 111 222');
    expect(s.el('customer-search-quick-add')!.textContent?.trim()).toBe('+ New customer “600 111 222”');
    await s.click('customer-search-quick-add');
    expect([s.el('customer-search-quick-name')!.value, s.el('customer-search-quick-phone')!.value]).toEqual(['', '600 111 222']);
    await s.click('customer-search-quick-cancel');
    await s.type('customer-picker-search', 'Marta');
    await s.click('customer-search-quick-add');
    expect([s.el('customer-search-quick-name')!.value, s.el('customer-search-quick-phone')!.value]).toEqual(['Marta', '']);
  });

  it('«Create and assign» waits for a name, creates the card (walk-in) and assigns it', async () => {
    const s = await setup(null, undefined, true);
    await s.quickAdd('600 999 888');
    s.net.onApi((call) =>
      sent(call).path.endsWith('/by_phone') ? json({ rows: [] }) : json({ ...DETAIL, id: 'c9', name: 'Marta', company_name: '', tax_id: '', address: '', city: '', postal_code: '', country: '' }, 201),
    );
    await s.click('customer-search-quick-submit');
    expect(s.net.api.map((c) => sent(c).path)).toEqual(['/api/customer/customers/by_phone', '/api/customer/customers']);
    expect(sent(s.net.api[1]).body).toEqual({
      name: 'Marta',
      phone: '600 999 888',
      source: 'walk_in',
      attempt_key: expect.stringMatching(/^customer-[\w-]{36}$/),
    });
    expect(s.value.value).toEqual({
      customer_id: 'c9',
      customer_name: 'Marta',
      display_name: 'Marta',
      customer_tax_id: '',
      customer_address: '',
      customer_country: '',
    });
  });

  it('a phone that is already a live card\'s is shown and asked about: nothing is assigned until a choice (F12, F18)', async () => {
    const s = await setup(null, undefined, true);
    await s.results([]);
    await s.type('customer-picker-search', '600 111 222');
    await s.click('customer-search-quick-add');
    await s.type('customer-search-quick-name', 'Marta López');
    s.net.onApi((call) =>
      sent(call).path.endsWith('/by_phone')
        ? json({ rows: [{ id: 'c1', name: 'Ana García', email: '', phone: '+34600111222' }] })
        : json(DETAIL),
    );
    await s.click('customer-search-quick-submit');
    expect(s.net.api.map((c) => sent(c).path)).toEqual(['/api/customer/customers/by_phone']);
    expect(s.value.value).toBeNull();
    expect(s.el('customer-search-phone-taken')!.textContent).toContain(
      'There is already Ana García with this phone. Use that card or create a new one?',
    );
    await s.click('customer-search-use-c1');
    expect(s.net.api.map((c) => sent(c).path)).toEqual(['/api/customer/customers/by_phone', '/api/customer/customers/detail']);
    expect(s.value.value).toEqual(SNAPSHOT);
  });

  it('correcting the phone takes the question away, and «Create and assign» asks who has the new one (hub#4752)', async () => {
    const s = await setup(null, undefined, true);
    await s.results([]);
    await s.type('customer-picker-search', 'Marta Solís');
    await s.click('customer-search-quick-add');
    await s.type('customer-search-quick-phone', '600 000 111');
    const owners: Record<string, { id: string; name: string; email: string; phone: string }> = {
      '600 000 111': { id: 'c1', name: 'Rosa Vidal', email: '', phone: '+34600000111' },
      '600 000 222': { id: 'c2', name: 'Marta Solís', email: '', phone: '+34600000222' },
    };
    s.net.onApi((call) => json({ rows: [owners[sent(call).query.phone]] }));
    await s.click('customer-search-quick-submit');
    expect(s.el('customer-search-phone-taken')!.textContent).toContain('There is already Rosa Vidal with this phone.');

    await s.type('customer-search-quick-phone', '600 000 222');
    expect([s.el('customer-search-phone-taken'), s.el('customer-search-quick-submit')?.textContent?.trim()]).toEqual([
      null,
      'Create and assign',
    ]);
    await s.click('customer-search-quick-submit');
    expect(s.net.api.map((c) => sent(c).query.phone)).toEqual(['600 000 111', '600 000 222']);
    expect(s.el('customer-search-phone-taken')!.textContent).toContain('There is already Marta Solís with this phone.');
    expect(s.value.value).toBeNull();
  });

  it('«Create a new one» creates the card despite the shared phone (a mother and her daughter)', async () => {
    const s = await setup(null, undefined, true);
    await s.results([]);
    await s.type('customer-picker-search', 'Marta López');
    await s.click('customer-search-quick-add');
    await s.type('customer-search-quick-phone', '600 111 222');
    s.net.onApi((call) =>
      sent(call).path.endsWith('/by_phone')
        ? json({ rows: [{ id: 'c1', name: 'Ana García', email: '', phone: '+34600111222' }] })
        : json({ ...DETAIL, id: 'c9', name: 'Marta López', tax_id: '', address: '', city: '', postal_code: '', country: '' }, 201),
    );
    await s.click('customer-search-quick-submit');
    await s.click('customer-search-create-anyway');
    expect(sent(s.net.api.at(-1)!)).toMatchObject({ path: '/api/customer/customers', body: { name: 'Marta López', phone: '600 111 222' } });
    expect(s.value.value?.customer_id).toBe('c9');
  });

  it('with several cards on that phone, lists them all to choose', async () => {
    const s = await setup(null, undefined, true);
    await s.results([]);
    await s.type('customer-picker-search', '600 111 222');
    await s.click('customer-search-quick-add');
    await s.type('customer-search-quick-name', 'Marta');
    s.net.onApi(() =>
      json({
        rows: [
          { id: 'c1', name: 'Ana García', email: '', phone: '+34600111222' },
          { id: 'c2', name: 'Lucía García', email: '', phone: '+34600111222' },
        ],
      }),
    );
    await s.click('customer-search-quick-submit');
    expect(s.el('customer-search-phone-taken')!.textContent).toContain(
      'These customers already have this phone. Use one of them or create a new one?',
    );
    expect([s.el('customer-search-use-c1'), s.el('customer-search-use-c2')].map((b) => b?.textContent?.trim())).toEqual([
      'Use Ana García',
      'Use Lucía García',
    ]);
    expect(s.value.value).toBeNull();
  });

  it('a phone that is not one of its country is said inside the form', async () => {
    const s = await setup(null, undefined, true);
    await s.quickAdd('600111');
    s.net.onApi((call) =>
      sent(call).path.endsWith('/by_phone') ? json({ rows: [] }) : refusal(422, 'customer.phone_invalid', PHONE_INVALID, { phone: PHONE_INVALID }),
    );
    await s.click('customer-search-quick-submit');
    expect(s.el('customer-search-quick-phone')!.errorText).toBe(PHONE_INVALID);
    expect(s.value.value).toBeNull();
  });

  it('the reason under the phone goes as soon as the phone is corrected, and the name keeps its own (CUSTOMER-F25)', async () => {
    const s = await setup(null, undefined, true);
    await s.quickAdd('123');
    s.net.onApi((call) =>
      sent(call).path.endsWith('/by_phone')
        ? json({ rows: [] })
        : refusal(422, 'invalid_payload', 'Check the highlighted details.', { phone: PHONE_INVALID, name: 'Too long.' }),
    );
    await s.click('customer-search-quick-submit');
    expect([s.el('customer-search-quick-phone')!.errorText, s.el('customer-search-quick-name')!.errorText]).toEqual([PHONE_INVALID, 'Too long.']);

    // A keystroke: the native input says it (as Ionic's does in a browser), then the field's ionInput.
    s.el('customer-search-quick-phone')!.dispatchEvent(new Event('input', { bubbles: true }));
    await s.type('customer-search-quick-phone', '+34 600 000 102');
    expect([s.el('customer-search-quick-phone')!.errorText || '', s.el('customer-search-quick-name')!.errorText]).toEqual(['', 'Too long.']);
  });

  it('«Create» with a searched phone and no name marks the name and creates nothing, until it is written', async () => {
    const s = await setup(null, undefined, true);
    await s.results([]);
    await s.type('customer-picker-search', '600 111 222');
    await s.click('customer-search-quick-add');
    expect(s.el('customer-search-quick-submit')!.disabled).toBeFalsy();
    await s.click('customer-search-quick-submit');
    expect(s.el('customer-search-quick-name')!.errorText).toBe('Fill in this field.');
    expect(s.el('customer-search-quick-error')).toBeNull();
    expect(s.value.value).toBeNull();
    await s.type('customer-search-quick-name', 'Marta');
    expect(s.el('customer-search-quick-name')!.errorText || '').toBe('');
  });

  it('a refusal that names no field is said above the quick add until something is typed', async () => {
    const s = await setup(null, undefined, true);
    await s.quickAdd('600 000 103');
    s.net.onApi((call) => (sent(call).path.endsWith('/by_phone') ? json({ rows: [] }) : refusal(409, 'base.hub_busy', 'The business is busy. Try again.')));
    await s.click('customer-search-quick-submit');
    const said = () => [s.el('customer-search-quick-error')?.textContent?.trim() ?? null, s.el('customer-search-quick-phone')!.errorText || ''];
    expect(said()).toEqual(['The business is busy. Try again.', '']);

    s.el('customer-search-quick-phone')!.dispatchEvent(new Event('input', { bubbles: true }));
    await s.type('customer-search-quick-phone', '600 000 104');
    expect(said()).toEqual([null, '']);
  });

  it('a lost answer says so and «Create and assign» goes as the same attempt (hub#4292)', async () => {
    const s = await setup(null, WITHOUT_CONTACT, true);
    await s.quickAdd('');
    s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
    await s.click('customer-search-quick-submit');
    expect(document.body.textContent).toContain('We couldn’t confirm whether the customer was created. Saving again won’t create them twice.');
    s.net.onApi(() => json({ ...DETAIL, id: 'c9', name: 'Marta' }, 201));
    await s.click('customer-search-quick-submit');
    const [lost, retry] = s.net.api.map((call) => (sent(call).body as { attempt_key: string }).attempt_key);
    expect([typeof lost, retry]).toEqual(['string', lost]);
    expect(s.value.value?.customer_id).toBe('c9');
  });

  it('whoever does not see the customers\' contact details is never told who has that phone: the card is created (F18)', async () => {
    const s = await setup(null, WITHOUT_CONTACT, true);
    await s.results([]);
    await s.type('customer-picker-search', 'Marta');
    await s.click('customer-search-quick-add');
    await s.type('customer-search-quick-phone', '600 999 888');
    s.net.onApi(() => json({ ...DETAIL, id: 'c9', name: 'Marta', email: null, phone: null }, 201));
    await s.click('customer-search-quick-submit');
    expect(s.net.api.map((c) => sent(c).path)).toEqual(['/api/customer/customers']);
    expect(s.value.value?.customer_id).toBe('c9');
  });

  it('who cannot manage cards is not offered to create one', async () => {
    const s = await setup(null, { ...EMPLOYEE, permissions: ['customer.view'] }, true);
    await s.results([]);
    await s.type('customer-picker-search', 'Marta');
    expect(s.el('customer-search-quick-add')).toBeNull();
    document.body.innerHTML = '';
    const viewer = await setup(null, VIEWER, true);
    expect(viewer.el('customer-search-quick-add')).toBeNull();
  });
});

describe('CustomerSearch: markup', () => {
  it('has no OutfitKit tag and every filled control declares mode="md"', () => {
    expect(source).not.toMatch(/<ok[-]/);
    for (const tag of source.match(/<ion-(input|select|textarea)\b[^>]*>/gs) ?? []) if (/fill=/.test(tag)) expect(tag).toMatch(/mode="md"/);
  });
});


describe('CustomerSearch: the quick add with unsaved changes asks before closing (hub#1046, hub#1233, BASE-F05)', () => {
  async function quickAdd() {
    const s = await setup(null, undefined, true);
    await s.results([]);
    await s.type('customer-picker-search', 'Marta');
    await s.click('customer-search-quick-add');
    return s;
  }

  it('a typed name: Back, the «×», Escape and a tap outside ask «Discard changes?»; «Keep editing» keeps it', async () => {
    const s = await quickAdd();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.el('customer-search-modal'),
      change: () => s.type('customer-search-quick-name', 'Marta López'),
      restore: () => s.type('customer-search-quick-name', 'Marta'),
    });
  });

  it('«Discard changes» closes it and assigns nobody', async () => {
    const s = await quickAdd();
    const { answerUnsavedQuestion } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await s.type('customer-search-quick-phone', '600 000 000');
    await s.click('customer-search-modal-close');
    await answerUnsavedQuestion('discard');
    expect(s.isOpen.value).toBe(false);
    expect(s.value.value).toBeNull();
  });

  it('as opened (only what was searched), the «×», Escape and a tap outside close it without asking', async () => {
    const s = await quickAdd();
    const { expectUntouchedFormClosesAtOnce } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUntouchedFormClosesAtOnce({
      overlay: () => s.el('customer-search-modal'),
      reopen: async () => {
        s.isOpen.value = true;
        await flush();
        await s.click('customer-search-quick-add');
      },
    });
  });
});
