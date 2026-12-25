import { describe, expect, it } from 'vitest';

import { saidTwice } from './said-twice';

describe('saidTwice', () => {
  it('finds each entry of a list that reads as an earlier one, capitals and spaces aside', () => {
    expect(saidTwice(['Cliente\nAnular una cita', 'Número\nAnular una cita', 'cliente \n Anular una cita', 'Servicios', 'Servicios'])).toEqual([
      'cliente \n Anular una cita',
      'Servicios',
    ]);
  });

  it('keeps apart what only reads alike in part: the same datum of two tools is two entries', () => {
    expect(saidTwice(['Cliente\nAnular una cita', 'Cliente\nCambiar una cita', 'Cliente'])).toEqual([]);
  });
});
