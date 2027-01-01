import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { WidgetOut } from '../../../frontend/generated/operation-types/base';
import { addToBoard } from '../lib/home-board';
import { accessibleName, errorFrame, flush, memoryStorage, mountBase, subId } from '../__tests__/mount-base';
import { widget as homeWidget } from '../__tests__/home-fixtures';
import WidgetBoard from './WidgetBoard.vue';

/** A panel titled «Panel <key>», small. */
function widget(key: string, fields: Partial<WidgetOut> = {}): WidgetOut {
  return homeWidget(key, { title: `Panel ${key}`, size: 'sm', ...fields });
}

const CATALOGUE = [widget('a.one', { default: true }), widget('a.two'), widget('b.three', { default: true })];

/** WidgetPanel has its own tests: here only which panels, in which order. */
const PanelStub = {
  props: ['widget', 'variant'],
  template: '<article data-testid="widget" :data-key="widget.key" :data-variant="variant ?? \'soft\'" />',
};

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountBase(WidgetBoard, { locale, stubs: { WidgetPanel: PanelStub } });
  const call = await m.live();
  const show = (widgets: WidgetOut[], rev?: number) => m.result(call, 'base.widget.list', { widgets }, rev);
  const panels = () => m.wrapper.findAll('[data-testid="widget"]').map((w) => w.attributes('data-key'));
  const inDoc = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const allInDoc = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)];
  const stored = () => JSON.parse(localStorage.getItem('dashboard-hub') ?? 'null') as string[] | null;
  async function customize() {
    await m.wrapper.get('[data-testid="widgets-customize"]').trigger('click');
    await flush();
  }
  return { ...m, call, show, panels, inDoc, allInDoc, stored, customize };
}

/** The shell's `widget-list` block (base/spa.py): the catalogue as the live query answered it when the page loaded. */
function embed(list: { widgets: WidgetOut[] }): void {
  const block = document.createElement('script');
  block.id = 'widget-list';
  block.type = 'application/json';
  block.textContent = JSON.stringify(list);
  document.body.append(block);
}

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('WidgetBoard', () => {
  it('paints the panels the shell embedded at once, before base.widget.list answers; the live answer wins', async () => {
    // Learning the panels from the first live stream reopened the stream for their data on every load of the Home
    // (`net::ERR_ABORTED`).
    embed({ widgets: CATALOGUE });
    const s = await setup();
    expect(s.panels()).toEqual(['a.one', 'b.three']);
    expect(s.wrapper.find('[data-testid="widgets-loading"]').exists()).toBe(false);
    await s.show([widget('a.one', { default: true })]);
    expect(s.panels()).toEqual(['a.one']);
  });

  it('follows base.widget.list and says it is loading until it arrives', async () => {
    const s = await setup();
    expect(s.client.stream.subscriptions('base.widget.list').map((sub) => sub.params)).toEqual([{}]);
    // Ionic's hydrated elements patch `textContent`: the markup is what the person sees.
    expect(s.wrapper.get('[data-testid="widgets-loading"]').html()).toContain('Loading widgets…');
    await s.show(CATALOGUE);
    expect(s.wrapper.find('[data-testid="widgets-loading"]').exists()).toBe(false);
  });

  it("puts the catalogue's defaults while this browser chose nothing", async () => {
    const s = await setup();
    await s.show(CATALOGUE);
    expect(s.panels()).toEqual(['a.one', 'b.three']);
  });

  it("keeps this browser's choice and its order, without the panels whose app is gone", async () => {
    localStorage.setItem('dashboard-hub', JSON.stringify(['b.three', 'gone.x', 'a.two']));
    const s = await setup();
    await s.show(CATALOGUE);
    expect(s.panels()).toEqual(['b.three', 'a.two']);
  });

  it('shows at once a panel another screen puts on this board while the Home is open', async () => {
    const s = await setup();
    await s.show([...CATALOGUE, widget('reports.block.b1')]);
    await addToBoard('reports.block.b1', async () => CATALOGUE);
    await flush();
    expect(s.panels()).toEqual(['a.one', 'b.three', 'reports.block.b1']);
  });

  it('puts its first figures in colour in a row where the first of them is, one per colour, the rest in order', async () => {
    const tone = (key: string, value: number) => widget(key, { options: { tone: value } });
    const board = [widget('cash.balance'), tone('inventory.low', 6), widget('sale.chart', { kind: 'chart' }), tone('sale.today', 1)];
    localStorage.setItem('dashboard-hub', JSON.stringify([...board.map((panel) => panel.key), 'inventory.value']));
    const s = await setup();
    await s.show([...board, tone('inventory.value', 6)]);
    const row = s.wrapper.get('[data-testid="widgets-lively"]');
    expect(row.classes()).toContain('ep-stat-grid');
    const keys = (within: { findAll: (q: string) => { attributes: (n: string) => string | undefined }[] }) =>
      within.findAll('[data-testid="widget"]').map((panel) => [panel.attributes('data-key'), panel.attributes('data-variant')]);
    expect(keys(row)).toEqual([
      ['inventory.low', 'live'],
      ['sale.today', 'live'],
    ]);
    // What comes before the first figure in colour goes above the row, as the board's order says.
    expect(keys(s.wrapper.get('[data-testid="widgets-lead"]'))).toEqual([['cash.balance', 'soft']]);
    expect(keys(s.wrapper.get('[data-testid="widgets-rest"]'))).toEqual([
      ['sale.chart', 'soft'],
      ['inventory.value', 'soft'],
    ]);
    expect(s.panels()).toEqual(['cash.balance', 'inventory.low', 'sale.today', 'sale.chart', 'inventory.value']);
  });

  it('heads the board with the row in colour when a figure in colour comes first, with nothing above it', async () => {
    const tone = (key: string, value: number) => widget(key, { options: { tone: value } });
    const s = await setup();
    await s.show([tone('sale.today', 1), tone('sale.tickets', 2), widget('cash.balance', { default: true })].map((panel) => ({ ...panel, default: true })));
    expect(s.wrapper.find('[data-testid="widgets-lead"]').exists()).toBe(false);
    expect(s.panels()).toEqual(['sale.today', 'sale.tickets', 'cash.balance']);
  });

  it('has no row in colour with fewer than two figures that declare one', async () => {
    const s = await setup();
    await s.show([widget('a.one', { default: true, options: { tone: 1 } }), widget('b.three', { default: true })]);
    expect(s.wrapper.find('[data-testid="widgets-lively"]').exists()).toBe(false);
    expect(s.panels()).toEqual(['a.one', 'b.three']);
  });

  it('«Customize panel» lists the active ones and the available ones; adding one keeps it in this browser', async () => {
    const s = await setup('es');
    await s.show(CATALOGUE);
    expect(accessibleName(s.wrapper.get('[data-testid="widgets-customize"]').element)).toBe('Personalizar panel');
    // Its icon alone: the label is its name and its tooltip.
    expect(s.wrapper.get('[data-testid="widgets-customize"]').text()).toBe('');
    expect(s.wrapper.get('[data-testid="widgets-customize"]').attributes('title')).toBe('Personalizar panel');
    await s.customize();
    expect(s.allInDoc('widgets-active-item').map((el) => el.dataset.key)).toEqual(['a.one', 'b.three']);
    expect(s.allInDoc('widgets-available-item').map((el) => el.dataset.key)).toEqual(['a.two']);
    s.inDoc('widgets-add-a.two')!.click();
    await flush();
    expect(s.stored()).toEqual(['a.one', 'b.three', 'a.two']);
    expect(s.panels()).toEqual(['a.one', 'b.three', 'a.two']);
  });

  it('removing a panel takes it off the board; an empty board says how to add one', async () => {
    const s = await setup('es');
    await s.show(CATALOGUE);
    await s.customize();
    s.inDoc('widgets-remove-a.one')!.click();
    s.inDoc('widgets-remove-b.three')!.click();
    await flush();
    expect(s.stored()).toEqual([]);
    expect(s.panels()).toEqual([]);
    expect(s.wrapper.get('[data-testid="widgets-empty"]').text()).toBe('Panel vacío. Pulsa ⋮ para añadir widgets.');
  });

  it('dragging an active panel reorders the board', async () => {
    const s = await setup();
    await s.show(CATALOGUE);
    await s.customize();
    const complete = vi.fn();
    s.inDoc('widgets-active')!.dispatchEvent(new CustomEvent('ionItemReorder', { detail: { from: 1, to: 0, complete } }));
    await flush();
    expect(complete).toHaveBeenCalled();
    expect(s.stored()).toEqual(['b.three', 'a.one']);
    expect(s.panels()).toEqual(['b.three', 'a.one']);
  });

  it('«Recommended» goes back to the defaults', async () => {
    localStorage.setItem('dashboard-hub', JSON.stringify(['a.two']));
    const s = await setup();
    await s.show(CATALOGUE);
    await s.customize();
    s.inDoc('widgets-recommended')!.click();
    await flush();
    expect(s.stored()).toEqual(['a.one', 'b.three']);
  });

  it('«Close» closes the picker', async () => {
    const s = await setup();
    await s.show(CATALOGUE);
    await s.customize();
    s.inDoc('widgets-close')!.click();
    await flush();
    expect(s.inDoc('widgets-active')).toBeNull();
  });

  it.each([
    ['en', 'No active app offers widgets yet.'],
    ['es', 'Ninguna app activa ofrece widgets todavía.'],
  ] as const)('with no app offering panels the picker says so (%s)', async (locale, said) => {
    const s = await setup(locale);
    await s.show([]);
    await s.customize();
    expect(s.inDoc('widgets-none')!.textContent?.trim()).toBe(said);
  });

  it('a failed read says so, with «Retry»', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, 'base.widget.list'), 'internal'));
    await flush();
    expect(s.wrapper.get('[data-testid="widgets-error"]').text()).toContain('Could not load the panels');
    expect(s.wrapper.find('[data-testid="widgets-retry"]').exists()).toBe(true);
  });
});
