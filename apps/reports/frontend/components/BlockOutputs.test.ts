import { BarChart, BarList, LineChart, StatCard } from '@erplora/ui/components';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import { CURRENCY_LIST_ITEMS } from '../__tests__/fixtures';
import { mountReports } from '../__tests__/mount-reports';
import type { BlockResultOut } from '../../../../frontend/generated/operation-types/reports';
import BlockOutputs from './BlockOutputs.vue';

const sheet = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'report-block.css'), 'utf8');

const OUTPUTS: BlockResultOut['outputs'][number][] = [
  { type: 'text', text: 'Sales are up.' },
  { type: 'figure', label: 'Sales', value: 1200.5, format: 'currency' },
  { type: 'chart', kind: 'line', title: 'Sales by day', labels: ['Mon', 'Tue'], values: [500, 700.5], format: 'number' },
];

async function setup(outputs: BlockResultOut['outputs'][number][] = OUTPUTS, chartView = 'line') {
  return mountReports(BlockOutputs, {
    props: { outputs, chartView, money: { currency: 'EUR', decimals: 2 }, label: 'Sales this month' },
  });
}

describe('BlockOutputs', () => {
  it('lays figures on an auto-fit grid of 140 px columns, one column each, with no minimum height', () => {
    expect(sheet).toMatch(/\.ep-stat-grid \{\s*grid-template-columns: repeat\(auto-fit, minmax\(140px, 1fr\)\);\s*margin-block-end: 0\.75rem;/);
    expect(sheet).toMatch(/\.ep-stat-grid > \* \{\s*grid-column: auto;/);
    expect(sheet).toContain('min-height: 0');
  });

  it('renders text, figures and the library line chart with an accessible description', async () => {
    const m = await setup();
    expect(m.wrapper.text()).toContain('Sales are up.');
    expect(m.wrapper.getComponent(StatCard).props('value')).toBe('€1,200.50');
    const chart = m.wrapper.getComponent(LineChart);
    expect(chart.props()).toMatchObject({ labels: ['Mon', 'Tue'], description: 'Sales by day' });
    expect(chart.props('series')).toEqual([{ label: 'Sales by day', values: [500, 700.5] }]);
  });

  it('changes among line, bar, ranked list and its reachable data table', async () => {
    const m = await setup();
    await m.wrapper.setProps({ chartView: 'bar' });
    expect(m.wrapper.getComponent(BarChart).props('labels')).toEqual(['Mon', 'Tue']);
    await m.wrapper.setProps({ chartView: 'list' });
    expect(m.wrapper.getComponent(BarList).props('items')).toEqual([
      { label: 'Mon', value: 500, text: '500' },
      { label: 'Tue', value: 700.5, text: '700.5' },
    ]);
    await m.wrapper.setProps({ chartView: 'table' });
    const table = m.wrapper.get('[data-testid="block-output-table"]');
    expect(table.text()).toContain('Mon');
    expect(table.text()).toContain('700.5');
    expect(m.wrapper.get('[role="region"]').attributes('tabindex')).toBe('0');
  });

  it('shows the touched chart value without replacing its accessible table', async () => {
    const m = await setup();
    await m.wrapper.get('.ep-chart__area').trigger('pointerdown', { clientX: 0 });
    expect(m.wrapper.get('[role="status"]').text()).toContain('Mon');
    expect(m.wrapper.get('[role="status"]').text()).toContain('500');
    expect(m.wrapper.get('caption').text()).toBe('Sales by day');
  });

  it('renders a returned table with headers and localized numbers', async () => {
    const m = await setup([{ type: 'table', columns: ['Day', 'Sales'], rows: [['Monday', 1200.5]], formats: {} }], '');
    const table = m.wrapper.get('table');
    expect(table.findAll('th').map((cell) => cell.text())).toContain('Sales');
    expect(table.text()).toContain('1,200.5');
    expect(table.get('caption').text()).toBe('Sales this month');
  });

  it('writes the amounts of a table in the business currency with its decimals, as its figures', async () => {
    const amounts: BlockResultOut['outputs'][number] = { type: 'table', columns: ['Method', 'Amount'], rows: [['Card', 665.6], ['Cash', 2.2]], formats: { Amount: 'currency' } };
    const m = await setup([amounts], '');
    const cells = m.wrapper.findAll('td');
    expect(cells.map((cell) => cell.text())).toEqual(['Card', '€665.60', 'Cash', '€2.20']);
    expect(cells[1].classes()).toContain('is-number');
  });

  it('writes the values of a chart of amounts in the business currency, in its data table and its list', async () => {
    const amounts: BlockResultOut['outputs'][number] = { type: 'chart', kind: 'bar', title: 'Sales by day', labels: ['Mon', 'Tue'], values: [500, 700.5], format: 'currency' };
    const m = await setup([amounts], 'table');
    expect(m.wrapper.findAll('td').map((cell) => cell.text())).toEqual(['Mon', '€500.00', 'Tue', '€700.50']);
    await m.wrapper.setProps({ chartView: 'list' });
    expect(m.wrapper.getComponent(BarList).props('items')).toEqual(CURRENCY_LIST_ITEMS);
  });

  it('keeps a wide table at its intrinsic width inside a keyboard-scrollable region, its caption in sight', async () => {
    const m = await setup([{ type: 'table', columns: ['Day', 'Sales'], rows: [['Monday', 1200.5]], formats: {} }], '');
    const region = m.wrapper.get('[data-testid="block-output-table"]');
    expect(region.attributes('role')).toBe('region');
    expect(region.attributes('tabindex')).toBe('0');
    expect(sheet).toMatch(/\.block-outputs\s*\{[^}]*min-width:\s*0/);
    expect(sheet).toMatch(/\.block-outputs__scroll\s*\{[^}]*inline-size:\s*100%/);
    expect(sheet).toMatch(/\.block-outputs table\s*\{[^}]*inline-size:\s*max-content;[^}]*min-inline-size:\s*100%/);
    expect(sheet).toMatch(/\.block-outputs__scroll\s*\{[^}]*container-type:\s*inline-size;/);
    expect(sheet).toMatch(/\.block-outputs caption\s*\{[^}]*position:\s*sticky;[^}]*inset-inline-start:\s*0;[^}]*max-inline-size:\s*100cqi;/);
  });

  it('holds only the sideways scroll of a table, so a finger on it still moves the report up and down', () => {
    const region = /\.block-outputs__scroll\s*\{([^}]*)\}/.exec(sheet)![1];
    expect(region).toMatch(/overscroll-behavior-x:\s*contain;/);
    expect(region).not.toMatch(/overscroll-behavior(-y)?:/);
  });

  it('labels an image and offers a returned file for download', async () => {
    const m = await setup([
      { type: 'image', media_type: 'image/png', data: 'aW1hZ2U=' },
      { type: 'file', name: 'result.txt', media_type: 'text/plain', data: 'eA==' },
    ], '');
    expect(m.wrapper.get('img').attributes('src')).toBe('data:image/png;base64,aW1hZ2U=');
    expect(m.wrapper.text()).toContain('Image');
    await m.wrapper.get('[data-testid="block-file-download"]').trigger('click');
    expect(m.wrapper.emitted('download')?.[0][0]).toMatchObject({ name: 'result.txt' });
  });
});
