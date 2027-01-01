import { BarList, LineChart, StatCard } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';

import { business } from '../../../../base/frontend/__tests__/business';
import { flush, mountReports } from '../__tests__/mount-reports';
import { block, CURRENCY_LIST_ITEMS } from '../__tests__/fixtures';
import type { BlockOut, BlockResultOut } from '../../../../frontend/generated/operation-types/reports';
import BlockPanel from './BlockPanel.vue';

const RECALCULATE = '/api/reports/blocks/recalculate';
const FIGURE: BlockResultOut['outputs'][number] = { type: 'figure', label: 'Sales', value: 1200.5, format: 'currency' };

function answered(outputs: BlockResultOut['outputs'][number][], status: 'done' | 'empty' | 'failed' = 'done'): BlockOut {
  return { ...block(), pinned: true, result: { ...block().result!, status, outputs } };
}

async function setup(answer: [number, unknown] = [200, block()]) {
  const m = await mountReports(BlockPanel, {
    props: { id: 'b1', title: 'November review', request: 'Sales this month' },
    answers: { [RECALCULATE]: answer },
  });
  const stream = await m.live();
  await m.result(stream, 'base.business.get', business());
  await flush();
  return m;
}

describe('BlockPanel', () => {
  it('calculates its block again when the Home opens, a figure card named by the report while it waits', async () => {
    let release: (response: Response) => void = () => {};
    const api = () => new Promise<Response>((resolve) => (release = resolve));
    const m = await mountReports(BlockPanel, { props: { id: 'b1', title: 'November review', request: 'Sales this month' }, api });
    const card = m.wrapper.getComponent(StatCard);
    expect(card.props()).toMatchObject({ label: 'November review', loading: true, to: undefined });
    expect(m.sent()).toEqual([expect.objectContaining({ method: 'POST', path: RECALCULATE, body: { id: 'b1' } })]);
    release(Response.json(block()));
    await flush();
    expect(m.wrapper.findComponent(StatCard).exists()).toBe(false);
  });

  it('draws its chart as the notebook does, under its first figure, and opens the report', async () => {
    const m = await setup([200, { ...block(), chart: 'line' }]);
    const card = m.find('reports-block-panel');
    expect(card.attributes('href')).toBe('/reports/reports/r1');
    expect(card.text()).toContain('November review');
    expect(card.text()).toContain('Sales this month');
    expect(m.find('reports-block-panel-figure').text()).toBe('€1,200.50');
    expect(m.wrapper.getComponent(LineChart).props('labels')).toEqual(['Mon', 'Tue']);
  });

  it('writes the values of its chart of amounts in the business currency, as the notebook writes them', async () => {
    const amounts: BlockResultOut['outputs'][number] = { type: 'chart', kind: 'list', title: 'Sales by day', labels: ['Mon', 'Tue'], values: [500, 700.5], format: 'currency' };
    const m = await setup([200, { ...answered([amounts]), chart: 'list' }]);
    expect(m.wrapper.getComponent(BarList).props('items')).toEqual(CURRENCY_LIST_ITEMS);
  });

  it('shows a block with figures and no chart as its first figure, which opens the report', async () => {
    const m = await setup([200, answered([FIGURE, { ...FIGURE, label: 'Tickets', value: 48, format: 'number' }])]);
    expect(m.wrapper.getComponent(StatCard).props()).toMatchObject({
      label: 'November review',
      note: 'Sales this month',
      value: '€1,200.50',
      to: '/reports/reports/r1',
    });
  });

  it('says «No data» when the block has nothing to paint', async () => {
    for (const nothing of [answered([], 'empty'), answered([{ type: 'text', text: 'Nothing sold.' }])]) {
      const m = await setup([200, nothing]);
      expect(m.wrapper.getComponent(StatCard).props()).toMatchObject({ value: null, emptyLabel: 'No data', error: false });
    }
  });

  it('says it could not load, with Retry, when its calculation fails or is refused', async () => {
    const failed = answered([], 'failed');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    for (const answer of [[200, failed], [404, { error: { code: 'not_found', message: 'This block no longer exists.' } }]] as const) {
      const m = await setup([...answer]);
      const card = m.wrapper.getComponent(StatCard);
      expect(card.props()).toMatchObject({ label: 'November review', error: true, to: undefined });
      m.answerBy({ [RECALCULATE]: [200, answered([FIGURE])] });
      card.vm.$emit('retry');
      await flush();
      expect(m.wrapper.getComponent(StatCard).props()).toMatchObject({ error: false, value: '€1,200.50' });
    }
    expect(warn).toHaveBeenCalledWith("reports: the Home's panel of block b1 could not be calculated", expect.any(Error));
    warn.mockRestore();
  });
});
