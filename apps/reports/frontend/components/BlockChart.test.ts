import { BarChart, BarList, LineChart, type Money } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { mountReports } from '../__tests__/mount-reports';
import type { ChartOut } from '../../../../frontend/generated/operation-types/reports';
import type { ChartOutput } from '../lib/outputs';
import BlockChart from './BlockChart.vue';

const CHART: ChartOutput = { type: 'chart', kind: 'line', title: 'Sales by day', labels: ['Mon', 'Tue'], values: [500, null], format: 'number' };
const MONEY: Money = { currency: 'EUR', decimals: 2 };

async function setup(kind: ChartOut['kind'], chart: ChartOutput = CHART, money?: Money) {
  return mountReports(BlockChart, { props: { chart, kind, label: 'Sales this month', money } });
}

describe('BlockChart', () => {
  it('draws the lines of a chart, described by its title', async () => {
    const m = await setup('line');
    expect(m.wrapper.getComponent(LineChart).props()).toMatchObject({
      labels: ['Mon', 'Tue'],
      series: [{ label: 'Sales by day', values: [500, null] }],
      description: 'Sales by day',
    });
  });

  it('draws its bars, described by what was asked when it has no title', async () => {
    const m = await setup('bar', { ...CHART, title: '' });
    expect(m.wrapper.getComponent(BarChart).props()).toMatchObject({
      series: [{ label: 'Sales this month', values: [500, null] }],
      description: 'Sales this month',
    });
  });

  it('ranks its values in a list, a value it lacks with a dash and no bar', async () => {
    const m = await setup('list');
    expect(m.wrapper.getComponent(BarList).props('items')).toEqual([
      { label: 'Mon', value: 500, text: '500' },
      { label: 'Tue', value: null, text: '—' },
    ]);
  });

  it('says the value touched', async () => {
    const m = await setup('line');
    expect(m.wrapper.find('[role="status"]').exists()).toBe(false);
    await m.wrapper.get('.ep-chart__area').trigger('pointerdown', { clientX: 0 });
    expect(m.wrapper.get('[role="status"]').text()).toBe('Mon: 500');
  });

  it('writes the values of a chart of amounts in the business currency, in its list, its touch and its axis', async () => {
    const amounts: ChartOutput = { ...CHART, format: 'currency' };
    const list = await setup('list', amounts, MONEY);
    expect(list.wrapper.getComponent(BarList).props('items')).toEqual([
      { label: 'Mon', value: 500, text: '€500.00' },
      { label: 'Tue', value: null, text: '—' },
    ]);
    const line = await setup('line', amounts, MONEY);
    expect(line.wrapper.getComponent(LineChart).props('format')?.(500)).toBe('€500.00');
    await line.wrapper.get('.ep-chart__area').trigger('pointerdown', { clientX: 0 });
    expect(line.wrapper.get('[role="status"]').text()).toBe('Mon: €500.00');
    const bar = await setup('bar', amounts, MONEY);
    expect(bar.wrapper.getComponent(BarChart).props('format')?.(500)).toBe('€500.00');
  });

  it('writes the values of a chart of percentages with their sign', async () => {
    const m = await setup('list', { ...CHART, format: 'percent', values: [25, null] });
    expect(m.wrapper.getComponent(BarList).props('items')).toEqual([
      { label: 'Mon', value: 25, text: '25%' },
      { label: 'Tue', value: null, text: '—' },
    ]);
  });
});
