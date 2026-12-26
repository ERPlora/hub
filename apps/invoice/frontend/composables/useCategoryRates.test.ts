import { describe, expect, it } from 'vitest';
import { nextTick, shallowRef } from 'vue';

import { GENERIC, genericAt } from '../__tests__/category-rates';
import { errorFrame, flush, mountComposable } from '../__tests__/mount-invoice';
import { blankLine, type DraftLine } from '../components/lines';
import { useCategoryRates } from './useCategoryRates';

const READ = 'invoice.quote.category_rates';
const generic: DraftLine = { ...blankLine(1, '21'), taxCategoryKey: GENERIC };

async function setup(rows: DraftLine[] = [generic], day: string | null = '2026-12-09') {
  const lines = shallowRef(rows);
  const date = shallowRef(day);
  let found!: ReturnType<typeof useCategoryRates>;
  const m = await mountComposable(() => {
    found = useCategoryRates(READ, lines, () => date.value);
  });
  const call = await m.live();
  return { ...m, call, lines, date, found };
}

describe('useCategoryRates', () => {
  it('asks for each category once with the document’s date, and puts its answer on the rows', async () => {
    const s = await setup([generic, { ...generic, uid: 2 }, blankLine(3, '10')]);
    expect(s.params(READ)).toEqual([{ categories: [GENERIC], date: '2026-12-09' }]);
    expect(s.found.pending.value).toBe(true);
    await s.result(READ, genericAt('22.00', '5.20'));
    expect(s.found.pending.value).toBe(false);
    expect(s.lines.value.map((line) => [line.taxRate, line.surchargeRate])).toEqual([['22', '5.20'], ['22', '5.20'], ['10', undefined]]);
  });

  it('another date asks again and waits for its rates', async () => {
    const s = await setup();
    await s.result(READ, genericAt('21.00'));
    s.date.value = '2026-12-10';
    await nextTick();
    expect([s.params(READ), s.found.pending.value]).toEqual([[{ categories: [GENERIC], date: '2026-12-10' }], true]);
    await s.reopen();
    await s.result(READ, genericAt('22.00'));
    expect([s.lines.value[0].taxRate, s.found.pending.value]).toEqual(['22', false]);
  });

  it('an item put on the sheet later takes the rates already known', async () => {
    const s = await setup();
    await s.result(READ, genericAt('22.00'));
    s.lines.value = [...s.lines.value, { ...generic, uid: 2 }];
    await nextTick();
    expect(s.lines.value.map((line) => line.taxRate)).toEqual(['22', '22']);
  });

  it('a document that can no longer change keeps its rates and waits for nothing', async () => {
    const s = await setup();
    await s.result(READ, genericAt('21.00'));
    s.date.value = null;
    await nextTick();
    expect(s.params(READ)).toEqual([{ categories: [] }]);
    await s.reopen();
    await s.result(READ, genericAt('22.00'));
    expect([s.lines.value[0].taxRate, s.found.rates.value.size, s.found.pending.value]).toEqual(['21', 0, false]);
  });

  it('settles at once with nothing to ask, when the rates come, and when they cannot be read', async () => {
    await (await setup([blankLine(1, '21')])).found.settled();
    for (const end of ['answer', 'error'] as const) {
      const s = await setup();
      let settled = false;
      void s.found.settled().then(() => (settled = true));
      await flush();
      expect(settled).toBe(false);
      if (end === 'answer') await s.result(READ, genericAt('21.00'));
      else s.call.push(errorFrame(s.subId(READ), 'invoice.boom'));
      await flush();
      expect(settled).toBe(true);
    }
  });
});
