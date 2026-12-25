import { describe, expect, it } from 'vitest';

import { sourceFilters } from './sources';

describe('sourceFilters', () => {
  it('says the filters a notebook was opened with as its list showed them', () => {
    expect(sourceFilters({ shown: ['Pago: Tarjeta', '«0007»'] })).toBe('Pago: Tarjeta · «0007»');
  });

  it('never says the code of one the list did not name', () => {
    const source = { params: { status: 'confirmed' }, shown: [] };
    expect(sourceFilters(source)).toBe('');
  });
});
