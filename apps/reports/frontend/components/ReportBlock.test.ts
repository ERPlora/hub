import { describe, expect, it, vi } from 'vitest';

import { flush, mountReports } from '../__tests__/mount-reports';
import { block } from '../__tests__/fixtures';
import ReportBlock from './ReportBlock.vue';

const stubs = {
  IonPopover: { props: ['isOpen'], template: '<div v-if="isOpen"><slot /></div>' },
  IonLabel: { template: '<span><slot /></span>' },
};

async function setup(props: Record<string, unknown> = {}) {
  return mountReports(ReportBlock, {
    props: { block: block(), canManage: true, money: { currency: 'EUR', decimals: 2 }, ...props },
    stubs,
  });
}

describe('ReportBlock', () => {
  it('shows the request and result on an opaque block', async () => {
    const m = await setup();
    expect(m.wrapper.get('article').classes()).toContain('ep-surface');
    expect(m.wrapper.get('h2').text()).toBe('Sales this month');
    expect(m.wrapper.text()).toContain('Sales are up.');
  });

  it('shows calculation steps, including correcting itself', async () => {
    const m = await setup({ calculating: true, correcting: true });
    expect(m.wrapper.text()).toContain('Reading Sales');
    expect(m.wrapper.text()).toContain('Calculating');
    expect(m.wrapper.text()).toContain('Correcting the calculation');
    expect(m.wrapper.get('article').attributes('aria-busy')).toBe('true');
  });

  it('shows empty and corrected states as text', async () => {
    const empty = { ...block(), result: { ...block().result!, status: 'empty' as const, outputs: [] } };
    const m = await setup({ block: empty });
    expect(m.wrapper.text()).toContain('No data in this period.');
    const corrected = { ...block(), result: { ...block().result!, corrected: true } };
    await m.wrapper.setProps({ block: corrected });
    expect(m.wrapper.text()).toContain('A calculation error corrected itself');
  });

  it('offers Retry for a failed calculation, including an unavailable runner', async () => {
    const failed = {
      ...block(),
      result: { ...block().result!, status: 'failed' as const, error: { code: 'runner_unavailable', message: 'Try later.', traceback: '' }, outputs: [] },
    };
    const m = await setup({ block: failed });
    expect(m.wrapper.text()).toContain('Try later.');
    await m.wrapper.get('[data-testid="block-b1-retry"]').trigger('click');
    expect(m.wrapper.emitted('recalculate')).toEqual([[failed]]);
  });

  it('asks for a change in place for a timeout', async () => {
    const failed = {
      ...block(),
      result: { ...block().result!, status: 'failed' as const, error: { code: 'timeout', message: 'Too slow.', traceback: '' }, outputs: [] },
    };
    const m = await setup({ block: failed });
    await m.wrapper.get('[data-testid="block-b1-change-error"]').trigger('click');
    (m.wrapper.vm as unknown as { changeText: string }).changeText = 'Group by week';
    await flush();
    await m.wrapper.get('form').trigger('submit');
    expect(m.wrapper.emitted('change')?.[0][0]).toMatchObject({ request: 'Group by week' });
  });

  it('switches chart type and opens data and read-only code with copy', async () => {
    const writeText = vi.fn(async () => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const m = await setup();
    await m.wrapper.get('[data-testid="block-b1-chart-bar"]').trigger('click');
    expect(m.wrapper.emitted('chart')?.[0]).toEqual([block(), 'bar']);
    await m.wrapper.get('[data-testid="block-b1-data"]').trigger('click');
    expect(m.wrapper.get('[data-testid="block-b1-data-panel"]').text()).toContain('Mon');
    await m.wrapper.get('[data-testid="block-b1-code"]').trigger('click');
    const code = m.wrapper.get('[data-testid="block-b1-code-panel"]');
    expect(code.get('code').text()).toBe('show.text("Done")');
    expect(code.get('code').attributes('contenteditable')).toBeUndefined();
    await m.wrapper.get('[data-testid="block-b1-copy"]').trigger('click');
    expect(writeText).toHaveBeenCalledWith('show.text("Done")');
  });

  it('offers change, duplicate, up, down and delete in its menu', async () => {
    const m = await setup();
    await m.wrapper.get('[data-testid="block-b1-menu"]').trigger('click');
    for (const action of ['edit', 'duplicate', 'up', 'down', 'delete']) {
      const item = m.wrapper.get(`[data-testid="block-b1-${action}"]`);
      expect(item.find('ion-icon').exists()).toBe(true);
      expect(item.text()).not.toBe('');
      await item.trigger('click');
      await flush();
      if (action === 'edit') expect(m.find('block-b1-change-input').exists()).toBe(true);
      else expect(m.wrapper.emitted(action)?.[0]).toEqual([block()]);
      await m.wrapper.get('[data-testid="block-b1-menu"]').trigger('click');
    }
  });

  it('keeps data, code and recalculation available without management permission', async () => {
    const m = await setup({ canManage: false });
    expect(m.find('block-b1-code').exists()).toBe(true);
    expect(m.find('block-b1-data').exists()).toBe(true);
    expect(m.find('block-b1-recalculate').exists()).toBe(true);
    expect(m.find('block-b1-menu').exists()).toBe(false);
    expect(m.find('block-b1-chart-bar').exists()).toBe(false);
  });
});
