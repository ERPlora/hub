import { HubIcon, resolveIcon } from '@erplora/ui/shell';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { narrowPage } from '../../../../base/frontend/__tests__/narrow-page';
import { flush, mountReports } from '../__tests__/mount-reports';
import { block } from '../__tests__/fixtures';
import { popoverStub } from '../__tests__/popover';
import ReportBlock from './ReportBlock.vue';

const sheet = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'report-block.css'), 'utf8');
const mocks = vi.hoisted(() => ({ saveExport: vi.fn(async () => true) }));
vi.mock('../lib/exports', async (importOriginal) => ({
  ...((await importOriginal()) as object),
  saveReportExport: mocks.saveExport,
}));
vi.mock('@erplora/ui/shell', (actual) => import('../../../../base/frontend/__tests__/narrow-page').then((m) => m.shellWithNarrowPage(actual)));

beforeEach(() => {
  narrowPage.value = false;
});

const stubs = {
  IonPopover: popoverStub(),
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

  it('lets its request take the free width and wrap to two lines before clipping', () => {
    expect(sheet).toMatch(/\.report-block__head\s*\{[^}]*flex-wrap:\s*wrap;/);
    expect(sheet).toMatch(/\.report-block__request span\s*\{[^}]*display:\s*-webkit-box;[^}]*white-space:\s*normal;[^}]*-webkit-line-clamp:\s*2;/);
    expect(sheet).toMatch(/@media\s*\(max-width:\s*640px\)\s*\{\s*\.report-block__request\s*\{\s*flex-basis:\s*auto;/);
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

  it('groups the chart kinds apart from data and code, each with its own baked icon', async () => {
    const m = await setup();
    const iconsIn = (selector: string): string[] => {
      const part = m.wrapper.get(selector).element;
      return m.wrapper.findAllComponents(HubIcon).filter((icon) => part.contains(icon.element)).map((icon) => icon.props('name'));
    };
    expect(m.wrapper.get('ion-segment').attributes('aria-label')).toBe('Chart type');
    const kinds = iconsIn('ion-segment');
    expect(kinds).toEqual(['ion:trending-up-outline', 'ion:bar-chart-outline', 'ion:list-outline']);
    expect(m.find('block-b1-chart-table').exists()).toBe(false);
    const row = iconsIn('.report-block__actions');
    expect(row).toEqual([...kinds, 'ion:grid-outline', 'ion:code-slash-outline', 'ion:refresh-outline', 'ion:ellipsis-vertical']);
    for (const icon of row) expect(resolveIcon(icon), icon).toBeTruthy();
    const after = m.wrapper.get('ion-segment').element.nextElementSibling!;
    expect(after.getAttribute('aria-hidden')).toBe('true');
    expect(after.nextElementSibling!.getAttribute('data-testid')).toBe('block-b1-data');
  });

  it('folds the chart kinds, data and code into its menu on a narrow screen', async () => {
    narrowPage.value = true;
    const m = await setup();
    expect(m.wrapper.find('ion-segment').exists()).toBe(false);
    expect(m.find('block-b1-data').exists()).toBe(false);
    expect(m.find('block-b1-code').exists()).toBe(false);
    expect(m.find('block-b1-recalculate').exists()).toBe(true);
    await m.find('block-b1-menu').trigger('click');
    await m.find('block-b1-chart-bar').trigger('click');
    expect(m.wrapper.emitted('chart')?.[0]).toEqual([block(), 'bar']);
    await m.find('block-b1-menu').trigger('click');
    expect(m.find('block-b1-chart-line').exists()).toBe(true);
    expect(m.find('block-b1-chart-list').exists()).toBe(true);
    await m.find('block-b1-data').trigger('click');
    expect(m.find('block-b1-data-panel').text()).toContain('Mon');
    await m.find('block-b1-menu').trigger('click');
    await m.find('block-b1-code').trigger('click');
    expect(m.find('block-b1-code-panel').exists()).toBe(true);
  });

  it('does not repeat the row tools in its menu on a wide screen', async () => {
    const m = await setup();
    await m.find('block-b1-menu').trigger('click');
    const menu = m.wrapper.get('[role="menu"]');
    for (const tool of ['chart-line', 'chart-bar', 'chart-list', 'data', 'code']) {
      expect(menu.find(`[data-testid="block-b1-${tool}"]`).exists(), tool).toBe(false);
    }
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

  it('downloads CSV for a table block with its id through a GET', async () => {
    const table = { ...block(), result: { ...block().result!, outputs: [{ type: 'table' as const, columns: ['Day'], rows: [['Mon']] }] } };
    const file = { filename: 'block.csv', content_type: 'text/csv', content_base64: btoa('Day\nMon') };
    const m = await setup({ block: table });
    mocks.saveExport.mockClear();
    m.answerBy({ '/api/reports/blocks/csv': [200, file] });
    await m.find('block-b1-menu').trigger('click');
    await m.find('block-b1-csv').trigger('click');
    await flush();
    expect(m.sent().find((call) => call.path === '/api/reports/blocks/csv')).toMatchObject({ method: 'GET', query: { id: 'b1' } });
    expect(mocks.saveExport).toHaveBeenCalledWith(file, expect.any(Function));
  });

  it('keeps a CSV 404 as inline feedback in its block', async () => {
    const m = await setup();
    m.answerBy({ '/api/reports/blocks/csv': [404, { error: { code: 'not_found', message: 'No table to export' } }] });
    await m.find('block-b1-menu').trigger('click');
    await m.find('block-b1-csv').trigger('click');
    await flush();
    expect(m.find('block-b1-export-error').text()).toContain('No table to export');
  });

  it('does not offer CSV without a table or a chart', async () => {
    const text = { ...block(), result: { ...block().result!, outputs: [{ type: 'text' as const, text: 'Done' }] } };
    const m = await setup({ block: text });
    await m.find('block-b1-menu').trigger('click');
    expect(m.find('block-b1-csv').exists()).toBe(false);
  });

  it('offers the Home in its menu only for a figure or a chart of a saved report', async () => {
    const text = { ...block(), result: { ...block().result!, outputs: [{ type: 'text' as const, text: 'Done' }] } };
    const cases: [Record<string, unknown>, boolean][] = [[{ saved: true }, true], [{}, false], [{ saved: true, block: text }, false]];
    for (const [props, offered] of cases) {
      const m = await setup(props);
      await m.find('block-b1-menu').trigger('click');
      expect(m.find('block-b1-home').exists(), JSON.stringify(props)).toBe(offered);
      if (!offered) continue;
      await m.find('block-b1-home').trigger('click');
      await flush();
      expect(m.wrapper.emitted('home')).toEqual([[block(), true]]);
    }
  });

  it('keeps data, code and recalculation available without management permission', async () => {
    for (const narrow of [false, true]) {
      narrowPage.value = narrow;
      const m = await setup({ canManage: false });
      expect(m.find('block-b1-code').exists()).toBe(true);
      expect(m.find('block-b1-data').exists()).toBe(true);
      expect(m.find('block-b1-recalculate').exists()).toBe(true);
      expect(m.find('block-b1-menu').exists()).toBe(false);
      expect(m.find('block-b1-chart-bar').exists()).toBe(false);
    }
  });
});
