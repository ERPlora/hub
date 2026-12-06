import { BarChart, BarList, LineChart } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { mountReports } from '../__tests__/mount-reports';
import type { ChartKind } from '../operations';
import type { ChartOutput } from '../lib/outputs';
import BlockChart from './BlockChart.vue';

const CHART: ChartOutput = { type: 'chart', kind: 'line', title: 'Sales by day', labels: ['Mon', 'Tue'], values: [500, null] };

async function setup(kind: ChartKind, chart: ChartOutput = CHART) {
  return mountReports(BlockChart, { props: { chart, kind, label: 'Sales this month' } });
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
});
