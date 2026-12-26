// What a list says once an action of a row changed its state: whose row and what it is now, in one toast at a time.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import en from '../locale/en.json';
import es from '../locale/es.json';
import { sayRowChanged } from './row-changed';

const t = (key: string, named?: Record<string, unknown>) => `${key}(${String(named?.name)}, ${String(named?.state)})`;

describe('sayRowChanged', () => {
  it('names the row and its new state, and the next one takes the place of the last', () => {
    sayRowChanged('Ten off', 'Active', t);
    sayRowChanged('VIP', 'Inactive', t);
    expect(toastSuccess).toHaveBeenNthCalledWith(1, 'base.rows.changed(Ten off, Active)', { id: 'row-changed' });
    expect(toastSuccess).toHaveBeenNthCalledWith(2, 'base.rows.changed(VIP, Inactive)', { id: 'row-changed' });
  });

  it('a state still going on ends in its own dots', () => {
    sayRowChanged('Hours', 'Sending…', (_, named) => `${String(named?.name)}: ${String(named?.state)}.`);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith('Hours: Sending…', { id: 'row-changed' });
  });

  it('has its words in both languages', () => {
    expect([en.base.rows.changed, es.base.rows.changed]).toEqual(['{name}: {state}.', '{name}: {state}.']);
  });
});
