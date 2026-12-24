import { describe, expect, it } from 'vitest';

import { sourceValues } from './sources';

describe('sourceValues', () => {
  it('says the filters a notebook was opened with as its list showed them', () => {
    const source = { key: 'sales', label: 'Ventas', params: { payment_method_name: 'Card' }, shown: ['Pago: Tarjeta', '«0007»'], dates: [] };
    expect(sourceValues(source, 'es')).toBe('Pago: Tarjeta · «0007»');
  });

  it('leaves out the days the report’s period already says', () => {
    const params = { date_from: '2026-12-01', date_to: '2026-12-31' };
    const source = { key: 'appointment.appointment.list', label: 'Agenda', params, shown: [], dates: ['date_from', 'date_to'] };
    expect(sourceValues(source, 'es')).toBe('');
  });

  it('without them, says each filter’s value, a day in the person’s language', () => {
    const source = { key: 'sales', label: 'Ventas', params: { date_to: '2026-12-05', status: 'completed', tags: ['a', 'b'] }, shown: [], dates: [] };
    expect(sourceValues(source, 'es')).toBe('5 dic 2026 · completed · a · b');
    expect(sourceValues({ ...source, params: {} }, 'es')).toBe('');
  });
});
