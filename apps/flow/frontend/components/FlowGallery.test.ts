// The gallery (WORKBOOK FLOW-F04, F05, F08): ready-made automations by sector; a card opens (one at a
// time) to say what it will do, what you decide and what it will ask permission to do; «Use this one»
// creates it paused and ungranted; a card the business already has says how it is and offers «See it»;
// a card whose apps are missing is hidden and named below; a link can open one.
import { afterEach, describe, expect, it, vi } from 'vitest';

import { business } from '../../../../base/frontend/__tests__/business';
import { stubResizeObserver } from '../../../../base/frontend/__tests__/resize-observer';
import type { CatalogOut, FlowOut } from '../../../../frontend/generated/operation-types/flow';
import { click, mountFlow, settle } from '../__tests__/mount-flow';
import FlowGallery from './FlowGallery.vue';
import RecipeShelf from './RecipeShelf.vue';
import { catalogOf } from '../__tests__/catalog';

const ALL_EVENTS = [
  'customer.customer.created',
  'sale.sale.completed',
  'staff.member.created',
  'cash_register.session.closed',
  'verifactu.record.rejected',
  'appointment.appointment.marked_no_show',
  'reservation.reservation.created',
];
const catalog = (events = ALL_EVENTS, actions = ['task.task.create', 'customer.note.add']): CatalogOut => catalogOf({
  events: events.map((name) => ({ name, app: name.split('.')[0], app_name: name.split('.')[0] })),
  actions: actions.map((name) => ({ name, kind: 'command', app: name.split('.')[0], app_name: name.split('.')[0], description: '', fields: [], outputs: [] })),
});
const CREATED = { id: 'f9', name: 'Welcome a new customer', enabled: false } as FlowOut;
/** A text with its spaces plain: `Intl` writes «100,00 €» and «6:00 PM» with a no-break space. */
const plain = (text: string): string => text.replace(/\s/g, ' ');

async function setup(props: Record<string, unknown> = {}, answer: [number, unknown] = [201, CREATED]) {
  return mountFlow(FlowGallery, { props: { catalog: catalog(), flows: [], openCard: null, ...props }, answers: { '/api/flow/flows': answer } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Gallery', () => {
  it('shows the cards by sector, each with its name and its line', async () => {
    const m = await setup();
    expect(m.find('flow-gallery-sector-any').text()).toContain('Any business');
    expect(m.find('flow-gallery-sector-beauty').text()).toContain('Hair and beauty');
    expect(m.find('flow-gallery-sector-food').text()).toContain('Bars and restaurants');
    expect(m.wrapper.findAll('[data-testid^="flow-card-open-"]')).toHaveLength(10);
    expect(m.find('flow-card-open-welcome').text()).toContain('Welcome a new customer');
    expect(m.find('flow-card-open-welcome').text()).toContain('A day after a customer card is created');
  });

  it('a card opens, one at a time, to say what it does, what you decide and what it asks', async () => {
    const m = await setup();
    await click(m.find('flow-card-open-welcome').element);
    const panel = m.find('flow-card-panel-welcome');
    expect(panel.text()).toContain('When a customer card is created, it waits one day');
    expect(panel.text()).toContain('How long to wait');
    expect(panel.text()).toContain('Create a task');
    expect(panel.text()).toContain('To leave the task on the list.');
    await click(m.find('flow-card-open-noShow').element);
    expect(m.find('flow-card-panel-welcome').exists()).toBe(false);
    expect(m.find('flow-card-panel-noShow').text()).toContain('There is nothing to fill in. It is ready as it is.');
  });

  it('«Use this one» creates it paused and ungranted, and hands it over', async () => {
    const m = await setup();
    await click(m.find('flow-card-open-welcome').element);
    await click(m.find('flow-card-use-welcome').element);
    await settle();
    const [call] = m.sent();
    expect(call.path).toBe('/api/flow/flows');
    expect(call.body).toMatchObject({ name: 'Welcome a new customer', trigger: { kind: 'event', event: 'customer.customer.created' }, gallery_card: 'welcome' });
    // Born paused: the switch is not even sent.
    expect(call.body).not.toHaveProperty('enabled');
    expect(m.wrapper.emitted('created')).toEqual([[CREATED]]);
  });

  it('a card the business already has says how it is and offers «See it»; another on the same event warns', async () => {
    const mine = { id: 'f1', name: 'Mine', enabled: true, gallery_card: 'welcome', trigger: { kind: 'event', event: 'customer.customer.created' }, steps: [{ id: 's2', kind: 'command', operation: 'task.task.create', params: {} }], grants: [], missing_grants: ['task.task.create'] } as unknown as FlowOut;
    const m = await setup({ flows: [mine] });
    expect(m.find('flow-card-open-welcome').text()).toContain('Unfinished');
    await click(m.find('flow-card-open-welcome').element);
    expect(m.find('flow-card-panel-welcome').text()).toContain('Careful: “Mine” already starts with the same thing.');
    // «Use this one» stays, second to «See it», and makes a second one.
    expect((m.find('flow-card-use-welcome').element as unknown as { fill?: string }).fill).toBe('outline');
    expect(m.find('flow-card-panel-welcome').exists()).toBe(true);
    await click(m.find('flow-card-see-welcome').element);
    expect(m.wrapper.emitted('openFlow')).toEqual([[mine]]);
  });

  // hub#3383: «Active» and «See it» belonged to another automation that only started on the same event with the same
  // action, while the one made with the card was paused.
  it('a card says how the automation made with it is, and «See it» opens that one, not another on its event', async () => {
    const onEverySale = {
      id: 'every-sale',
      name: 'A task with every sale',
      enabled: true,
      gallery_card: '',
      trigger: { kind: 'event', event: 'sale.sale.completed' },
      steps: [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Sale' } }],
      grants: ['task.task.create'],
      missing_grants: [],
    } as unknown as FlowOut;
    const fromTheCard = { ...onEverySale, id: 'from-the-card', name: 'Flag a big sale', enabled: false, gallery_card: 'bigSaleTask' } as FlowOut;
    const m = await setup({ flows: [onEverySale, fromTheCard] });
    expect(m.find('flow-card-open-bigSaleTask').text()).toContain('Paused');
    expect(m.find('flow-card-open-bigSaleTask').text()).not.toContain('Active');
    await click(m.find('flow-card-open-bigSaleTask').element);
    expect(m.find('flow-card-panel-bigSaleTask').text()).toContain('Careful: “A task with every sale” already starts with the same thing.');
    await click(m.find('flow-card-see-bigSaleTask').element);
    expect(m.wrapper.emitted('openFlow')).toEqual([[fromTheCard]]);
  });

  it('a card nobody used has no state and no «See it», even with another automation on its event', async () => {
    const cashGap = {
      id: 'cash-gap',
      name: 'Check the cash gap',
      enabled: false,
      gallery_card: '',
      trigger: { kind: 'event', event: 'cash_register.session.closed', filter: { 'input.difference': { neq: 0 } } },
      steps: [{ id: 's1', kind: 'command', operation: 'task.task.create', params: { title: 'Gap' } }],
      grants: [],
      missing_grants: ['task.task.create'],
    } as unknown as FlowOut;
    const m = await setup({ flows: [cashGap] });
    expect(m.find('flow-card-open-cashClose').text()).not.toContain('Paused');
    await click(m.find('flow-card-open-cashClose').element);
    expect(m.find('flow-card-see-cashClose').exists()).toBe(false);
    expect((m.find('flow-card-use-cashClose').element as unknown as { fill?: string }).fill).toBe('solid');
  });

  it('hides the cards whose apps are not here and names them', async () => {
    const m = await setup({ catalog: catalog(ALL_EVENTS, ['customer.note.add']) });
    expect(m.wrapper.findAll('[data-testid^="flow-card-open-"]').map((el) => el.attributes('data-testid'))).toEqual(['flow-card-open-bigSaleNote']);
    expect(m.find('flow-gallery-hidden').text()).toBe('Some automations are hidden: they need Tasks.');
  });

  it("says the amounts in the business's money and the times on the clock of English", async () => {
    const m = await mountFlow(FlowGallery, { props: { catalog: catalog(), flows: [], openCard: null }, business: business() });
    await m.live();
    expect(plain(m.find('flow-card-open-bigSaleNote').text())).toContain('When a sale of €100.00 or more has a customer');
    expect(plain(m.find('flow-card-open-bigSaleTask').text())).toContain('When a sale over €100.00 is charged');
    expect(plain(m.find('flow-card-open-weekReview').text())).toContain('Every Friday at 6:00 PM');
    expect(plain(m.find('flow-card-open-morning').text())).toContain('Every day at 9:00 AM');
    await click(m.find('flow-card-open-bigSaleNote').element);
    const panel = plain(m.find('flow-card-panel-bigSaleNote').text());
    expect(panel).toContain("is €100.00 or more, it writes “Big sale” on the customer's card");
    expect(panel).toContain('€100.00 is 10000: money is in cents.');
    expect(panel).not.toMatch(/[«»]|100,00/);
  });

  it('says them in Spanish as Spanish writes them', async () => {
    const m = await mountFlow(FlowGallery, { props: { catalog: catalog(), flows: [], openCard: null }, business: business(), locale: 'es' });
    await m.live();
    expect(plain(m.find('flow-card-open-bigSaleNote').text())).toContain('Cuando una venta de 100,00 € o más tiene cliente');
    expect(plain(m.find('flow-card-open-weekReview').text())).toContain('Todos los viernes a las 18:00');
    await click(m.find('flow-card-open-bigSaleNote').element);
    expect(plain(m.find('flow-card-panel-bigSaleNote').text())).toContain('es de 100,00 € o más, escribe «Venta grande» en la ficha del cliente');
  });

  it('a link opens its card; the guide button asks for the guide', async () => {
    const m = await setup({ openCard: 'bigParty' });
    expect(m.find('flow-card-panel-bigParty').exists()).toBe(true);
    await click(m.find('flow-gallery-guide').element);
    expect(m.wrapper.emitted('guide')).toHaveLength(1);
  });

  it('the card a link opened stays in view when what is above goes away, until the person touches the page (hub#4418)', async () => {
    const page = stubResizeObserver();
    const shown = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    await setup({ openCard: 'bigParty' });
    const first = shown.mock.calls.length;
    expect(first).toBeGreaterThan(0);
    page.resize(500);
    expect(shown.mock.calls.length).toBe(first + 1);
    window.dispatchEvent(new Event('pointerdown'));
    page.resize(600);
    expect(shown.mock.calls.length).toBe(first + 1);
  });

  it('a refusal is said inside the card and nothing is created', async () => {
    const m = await setup({}, [422, { error: { code: 'invalid_payload', message: 'That does not happen in this business.' } }]);
    await click(m.find('flow-card-open-welcome').element);
    await click(m.find('flow-card-use-welcome').element);
    await settle();
    expect(m.find('flow-card-error-welcome').text()).toContain('That does not happen in this business.');
    expect(m.wrapper.emitted('created')).toBeUndefined();
  });

  // hub#3431: a double tap on «Use this one» made two automations. Each tap sent its own request: the second one came
  // before Ionic painted the button off, or once the first was answered and before its editor opened.
  describe('«Use this one» makes one automation per tap on purpose', () => {
    it('a second tap while it is being made does nothing: one request, one editor, and the button waits meanwhile', async () => {
      let answer: (response: Response) => void = () => undefined;
      const m = await setup();
      m.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
      await click(m.find('flow-card-open-welcome').element);
      const use = m.find('flow-card-use-welcome').element;
      // Two taps in a row, before Vue or Ionic paint anything in between.
      use.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
      use.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
      await settle();
      expect(m.sent().filter((call) => call.path === '/api/flow/flows')).toHaveLength(1);
      expect((use as unknown as { disabled?: boolean }).disabled).toBe(true);
      expect(use.querySelector('ion-spinner')).not.toBeNull();
      // Another card opened meanwhile waits too, without the spinner of the one being made.
      await click(m.find('flow-card-open-noShow').element);
      expect((m.find('flow-card-use-noShow').element as unknown as { disabled?: boolean }).disabled).toBe(true);
      expect(m.find('flow-card-use-noShow').element.querySelector('ion-spinner')).toBeNull();
      answer(Response.json(CREATED, { status: 201 }));
      await settle();
      expect(m.sent().filter((call) => call.path === '/api/flow/flows')).toHaveLength(1);
      expect(m.wrapper.emitted('created')).toEqual([[CREATED]]);
    });

    it('once made, a tap before its editor opens does nothing; back on the gallery, a tap makes a second one', async () => {
      const m = await setup();
      await click(m.find('flow-card-open-welcome').element);
      await click(m.find('flow-card-use-welcome').element);
      await settle();
      await click(m.find('flow-card-use-welcome').element);
      await settle();
      expect(m.sent().filter((call) => call.path === '/api/flow/flows')).toHaveLength(1);
      expect(m.wrapper.emitted('created')).toHaveLength(1);
      expect((m.find('flow-card-use-welcome').element as unknown as { disabled?: boolean }).disabled).toBe(true);

      // The page opens its editor (what AutomationsPage does with `created`), and the person comes back.
      await m.router.push('/flow/automations/f9?tab=permissions');
      await settle();
      expect((m.find('flow-card-use-welcome').element as unknown as { disabled?: boolean }).disabled).toBe(true);
      await m.router.push('/flow/automations');
      await settle();
      expect((m.find('flow-card-use-welcome').element as unknown as { disabled?: boolean }).disabled).toBe(false);
      expect(m.find('flow-card-use-welcome').element.querySelector('ion-spinner')).toBeNull();
      await click(m.find('flow-card-use-welcome').element);
      await settle();
      expect(m.sent().filter((call) => call.path === '/api/flow/flows')).toHaveLength(2);
      expect(m.wrapper.emitted('created')).toHaveLength(2);
    });

    it('after a refusal, the next tap tries again', async () => {
      const m = await setup({}, [500, { error: { code: 'internal', message: 'Something went wrong.' } }]);
      await click(m.find('flow-card-open-welcome').element);
      await click(m.find('flow-card-use-welcome').element);
      await settle();
      expect(m.find('flow-card-error-welcome').exists()).toBe(true);
      await click(m.find('flow-card-use-welcome').element);
      await settle();
      expect(m.sent().filter((call) => call.path === '/api/flow/flows')).toHaveLength(2);
    });
  });

  it('«Comes with …» sits under its own cards, before what is hidden (FLOW-F33)', async () => {
    const m = await setup({ catalog: catalog(['customer.customer.created']) });
    const shelf = m.wrapper.findComponent(RecipeShelf);
    expect(shelf.props('catalog')).toEqual(catalog(['customer.customer.created']));
    const order = [...m.find('flow-gallery').element.querySelectorAll('*')];
    expect(order.indexOf(m.find('flow-gallery-sector-any').element)).toBeLessThan(order.indexOf(m.find('flow-gallery-hidden').element));
    expect(m.params('flow.recipe.list')).toEqual([{}]);
  });
});
