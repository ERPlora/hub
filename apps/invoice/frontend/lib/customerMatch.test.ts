import { describe, expect, it } from 'vitest';

import { customerRow } from '../../../customer/frontend/__tests__/fixtures';
import { fitting, searchTerms } from './customerMatch';

const WEDDINGS = customerRow('c1', 'Marta Ríos', { company_name: 'Bodas Mar, S.L.', tax_id: 'B12345678' });
const NAMESAKE = customerRow('c2', 'Bodas Mar SL', { tax_id: 'B87654321' });
const NO_TAX_ID = customerRow('c3', 'Pintura Núñez');

const ids = (rows: { id: string }[]) => rows.map((row) => row.id);

describe('fitting', () => {
  it('fits a card by its tax ID, whatever its spaces, dashes, dots and capitals', () => {
    expect(ids(fitting([WEDDINGS, NAMESAKE], { name: 'Anyone', taxId: ' b-1234.5678 ' }))).toEqual(['c1']);
  });

  it('fits a card by its name or its company, whatever its accents, capitals and punctuation', () => {
    expect(ids(fitting([NO_TAX_ID], { name: 'PINTURA NUNEZ', taxId: '' }))).toEqual(['c3']);
    expect(ids(fitting([WEDDINGS], { name: 'bodas mar sl', taxId: '' }))).toEqual(['c1']);
    expect(ids(fitting([WEDDINGS], { name: 'Bodas', taxId: '' }))).toEqual([]);
  });

  it('a card with another tax ID does not fit by its name; one without a tax ID does', () => {
    expect(ids(fitting([NAMESAKE], { name: 'Bodas Mar SL', taxId: 'B12345678' }))).toEqual([]);
    expect(ids(fitting([NO_TAX_ID], { name: 'Pintura Nuñez', taxId: 'B11111111' }))).toEqual(['c3']);
  });

  it('gives every card that fits, so two of them are told apart from one', () => {
    expect(ids(fitting([WEDDINGS, NAMESAKE], { name: 'Bodas Mar SL', taxId: '' }))).toEqual(['c1', 'c2']);
  });
});

describe('searchTerms', () => {
  it('searches Customers by the tax ID as a card keeps it first, then by the name', () => {
    expect(searchTerms({ name: ' Bodas Mar SL ', taxId: 'B-1234 5678' })).toEqual(['B12345678', 'Bodas Mar SL']);
    expect(searchTerms({ name: 'Bodas Mar SL', taxId: '' })).toEqual(['Bodas Mar SL']);
  });
});
