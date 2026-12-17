import { describe, expect, it } from 'vitest';

import { codeRow } from '../__tests__/mount-online-order';
import { cardsAsListed, zoneOptions } from './qr-cards';

const FOUR = codeRow({ number: '4' });
const TEN = codeRow({ number: '10', zone_name: 'Hall' });
const BARE = codeRow({ number: '12', code: null });
const ALONE = codeRow({ number: '1', zone_name: null });
const ROWS = [ALONE, FOUR, TEN, BARE];
const numbers = (picked: { tables: { number: string }[] }) => picked.tables.map((row) => row.number);

describe('cardsAsListed', () => {
  it('without a filter or a selection takes every table with a QR, and says the list is whole', () => {
    const picked = cardsAsListed(ROWS, [], {});
    expect(numbers(picked)).toEqual(['1', '4', '10']);
    expect(picked.narrowed).toBe(false);
  });

  it('with the zone filter takes the tables with a QR of that zone', () => {
    const picked = cardsAsListed(ROWS, [], { zone_name: 'Terrace' });
    expect(numbers(picked)).toEqual(['4']);
    expect(picked.narrowed).toBe(true);
  });

  it('with a selection takes the selected tables with a QR, in the list’s order, over the filter', () => {
    const picked = cardsAsListed(ROWS, ['t10', 't12', 't1'], { zone_name: 'Terrace' });
    expect(numbers(picked)).toEqual(['1', '10']);
    expect(picked.narrowed).toBe(true);
  });

  it('a filter that leaves no table with a QR leaves nothing to print', () => {
    expect(numbers(cardsAsListed(ROWS, ['t12'], {}))).toEqual([]);
  });
});

describe('zoneOptions', () => {
  it('offers each zone of the list once, by name', () => {
    expect(zoneOptions(ROWS)).toEqual([
      { value: 'Hall', label: 'Hall' },
      { value: 'Terrace', label: 'Terrace' },
    ]);
  });
});
