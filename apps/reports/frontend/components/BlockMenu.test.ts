import { HubIcon } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { expectHeard } from '../../../../base/frontend/__tests__/native-button';
import { flush, mountReports } from '../__tests__/mount-reports';
import { block } from '../__tests__/fixtures';
import { popoverStub } from '../__tests__/popover';
import BlockMenu from './BlockMenu.vue';

const label = { template: '<span><slot /></span>' };
const stubs = { IonPopover: popoverStub(), IonLabel: label };
const slowPopover = popoverStub('by-hand');
const slowStubs = { IonPopover: slowPopover, IonLabel: label };

describe('BlockMenu', () => {
  it('opens the block actions and emits the chosen one', async () => {
    const m = await mountReports(BlockMenu, {
      props: { block: block(), first: false, last: false, views: ['line', 'bar', 'list'], chartView: 'line', folded: true },
      stubs,
    });
    await m.wrapper.get('[data-testid="block-b1-menu"]').trigger('click');
    await m.wrapper.get('[data-testid="block-b1-edit"]').trigger('click');
    expect(m.wrapper.emitted('edit')).toEqual([[]]);
    await m.wrapper.get('[data-testid="block-b1-menu"]').trigger('click');
    await m.wrapper.get('[data-testid="block-b1-chart-bar"]').trigger('click');
    expect(m.wrapper.emitted('chart')).toEqual([[block(), 'bar']]);
    await m.wrapper.get('[data-testid="block-b1-menu"]').trigger('click');
    await m.wrapper.get('[data-testid="block-b1-data"]').trigger('click');
    expect(m.wrapper.emitted('data')).toEqual([[]]);
    await m.wrapper.get('[data-testid="block-b1-menu"]').trigger('click');
    await m.wrapper.get('[data-testid="block-b1-delete"]').trigger('click');
    expect(m.wrapper.emitted('delete')).toEqual([[block()]]);
  });

  it('offers the chart kinds and data only when they are folded into it, and never how a block is calculated', async () => {
    const m = await mountReports(BlockMenu, {
      props: { block: block(), first: false, last: false, views: ['line', 'bar', 'list'], chartView: 'line' },
      stubs,
    });
    await m.find('block-b1-menu').trigger('click');
    for (const tool of ['chart-line', 'chart-bar', 'chart-list', 'data']) {
      expect(m.find(`block-b1-${tool}`).exists(), tool).toBe(false);
    }
    await m.wrapper.setProps({ folded: true });
    for (const tool of ['chart-line', 'chart-bar', 'chart-list', 'data']) {
      expect(m.find(`block-b1-${tool}`).exists(), tool).toBe(true);
    }
    expect(m.find('block-b1-code').exists()).toBe(false);
  });

  it('acts on the chosen option once the menu has gone, so moving its block leaves no menu behind', async () => {
    const m = await mountReports(BlockMenu, { props: { block: block(), first: false, last: false }, stubs: slowStubs });
    await m.find('block-b1-menu').trigger('click');
    await m.find('block-b1-down').trigger('click');
    m.wrapper.findComponent(slowPopover).vm.$emit('willDismiss');
    await flush();
    expect(m.wrapper.emitted('down')).toBeUndefined();
    m.wrapper.findComponent(slowPopover).vm.$emit('didDismiss');
    expect(m.wrapper.emitted('down')).toEqual([[block()]]);
  });

  it('stays open when opened again while its last closing is still finishing', async () => {
    const m = await mountReports(BlockMenu, { props: { block: block(), first: false, last: false }, stubs: slowStubs });
    await m.find('block-b1-menu').trigger('click');
    await m.find('block-b1-duplicate').trigger('click');
    await m.find('block-b1-menu').trigger('click');
    m.wrapper.findComponent(slowPopover).vm.$emit('didDismiss');
    await flush();
    expect(m.wrapper.emitted('duplicate')).toEqual([[block()]]);
    expect(m.find('block-b1-duplicate').exists()).toBe(true);
    m.wrapper.findComponent(slowPopover).vm.$emit('willDismiss');
    await flush();
    expect(m.find('block-b1-duplicate').exists()).toBe(false);
    expect(m.find('block-b1-menu').attributes('aria-expanded')).toBe('false');
  });

  it('offers CSV only when the block can export it', async () => {
    const m = await mountReports(BlockMenu, {
      props: { block: block(), first: false, last: false, canExportCsv: true },
      stubs,
    });
    await m.find('block-b1-menu').trigger('click');
    await m.find('block-b1-csv').trigger('click');
    expect(m.wrapper.emitted('csv')).toEqual([[]]);
    await m.wrapper.setProps({ canExportCsv: false });
    await m.find('block-b1-menu').trigger('click');
    expect(m.find('block-b1-csv').exists()).toBe(false);
  });

  it('puts the block on the Home, or takes it off, with its icon and words, only where it is offered', async () => {
    const m = await mountReports(BlockMenu, { props: { block: block(), first: false, last: false }, stubs });
    await m.find('block-b1-menu').trigger('click');
    expect(m.find('block-b1-duplicate').exists()).toBe(true);
    expect(m.find('block-b1-home').exists()).toBe(false);
    await m.find('block-b1-menu').trigger('click');
    await m.wrapper.setProps({ pinnable: true });
    await m.find('block-b1-menu').trigger('click');
    expect(m.find('block-b1-home').text()).toBe('Put on Home');
    expect(m.find('block-b1-home').findComponent(HubIcon).props('name')).toBe('ion:home-outline');
    await m.find('block-b1-home').trigger('click');
    expect(m.wrapper.emitted('home')).toEqual([[block(), true]]);
    const pinned = { ...block(), pinned: true };
    await m.wrapper.setProps({ block: pinned });
    await m.find('block-b1-menu').trigger('click');
    expect(m.find('block-b1-home').text()).toBe('Remove from Home');
    expect(m.find('block-b1-home').findComponent(HubIcon).props('name')).toBe('ion:close-circle-outline');
    await m.find('block-b1-home').trigger('click');
    expect(m.wrapper.emitted('home')?.[1]).toEqual([pinned, false]);
  });

  it('a screen reader hears its button expanded while the menu is open', async () => {
    const m = await mountReports(BlockMenu, { props: { block: block(), first: false, last: false }, stubs, attachTo: document.body });
    const toggle = () => m.find('block-b1-menu').element;
    await expectHeard(toggle, 'aria-expanded', 'false');
    await m.find('block-b1-menu').trigger('click');
    await expectHeard(toggle, 'aria-expanded', 'true');
    m.wrapper.unmount();
  });
});
