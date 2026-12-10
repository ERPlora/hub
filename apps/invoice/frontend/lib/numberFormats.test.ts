// The usual number formats a series or the quotes' numbering is chosen from, each read as the first number it gives
// with the prefix and the year, and the format a saved one is in the list or, if none, «Other format».
import { describe, expect, it } from 'vitest';

import { firstNumber, listedFormat, NUMBER_FORMATS } from './numberFormats';

describe('the usual number formats', () => {
  it('are the default one and three more, each written with the prefix and the year', () => {
    expect(NUMBER_FORMATS.map((format) => firstNumber(format, { prefix: 'FACT', year: 2026 }))).toEqual([
      'FACT-2026-000001',
      'FACT-2026-0001',
      'FACT/2026/0001',
      'FACT20260001',
    ]);
  });

  it('none leaves out the year or the prefix: the series starts again every year and TICKET, FACT and RECT would repeat numbers', () => {
    for (const format of NUMBER_FORMATS.filter(Boolean)) {
      expect(format).toContain('{year}');
      expect(format).toContain('{prefix}');
    }
  });

  it('writes the first number as the server does: the width is a minimum and {seq} has none', () => {
    expect(firstNumber('{prefix}{year}{seq}', { prefix: 'PRE', year: 2027 })).toBe('PRE20271');
    expect(firstNumber('', { prefix: 'PRE', year: 2027 })).toBe('PRE-2027-000001');
  });

  it('writes the code of the series where a format typed by hand asks for it', () => {
    expect(firstNumber('{code}/{year}/{prefix}{seq:03d}', { prefix: 'F', code: 'SHOP', year: 2026 })).toBe('SHOP/2026/F001');
  });
});

describe('the listed format a saved one is', () => {
  it('empty and the default written out are the default entry', () => {
    expect([listedFormat(''), listedFormat('{prefix}-{year}-{seq:06d}')]).toEqual(['', '']);
  });

  it('one of the list is itself', () => {
    expect(listedFormat('{prefix}/{year}/{seq:04d}')).toBe('{prefix}/{year}/{seq:04d}');
  });

  it('any other is none: it goes under «Other format»', () => {
    expect([listedFormat('VFT{year}-A-{seq:04d}'), listedFormat('{code}-{year}-{seq:04d}')]).toEqual([null, null]);
  });
});
