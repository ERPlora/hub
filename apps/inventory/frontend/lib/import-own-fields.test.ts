import { describe, expect, it } from 'vitest';

import type { CustomFieldValueOut } from '../../../../base/frontend/operations/custom_fields';
import { guessOwnFields, ownFieldColumn, ownFieldOf, ownFieldValues } from './import-own-fields';

const field = (id: string, name: string, field_type: CustomFieldValueOut['field_type']): CustomFieldValueOut => ({
  field_id: id, name, field_type, options: [], is_required: false, sort_order: 0, value: '',
});
const FIELDS = [field('w', 'Peso', 'number'), field('v', 'Vegano', 'boolean'), field('d', 'Caduca', 'date'), field('o', 'Orígen', 'text')];
const [W, V, D, O] = FIELDS.map((f) => ownFieldColumn(f.field_id));

describe('the custom fields of the business in a product file', () => {
  it('a column no other field took goes to the custom field its header names, once', () => {
    expect(guessOwnFields(['Nombre', 'PESO', 'origen', 'peso', 'Notas'], ['name', '', '', '', ''], FIELDS)).toEqual(['name', W, O, '', '']);
    expect(guessOwnFields(['Peso'], ['stock'], FIELDS)).toEqual(['stock']);
  });

  it('tells the custom field a column goes to', () => {
    expect(ownFieldOf(V, FIELDS)?.name).toBe('Vegano');
    expect([ownFieldOf('name', FIELDS), ownFieldOf(ownFieldColumn('gone'), FIELDS)]).toEqual([undefined, undefined]);
  });

  const read = (values: string[], locale: string, numbers?: boolean[]) => ownFieldValues({ line: 2, values, ...(numbers ? { numbers } : {}) }, [W, V, D, O], { fields: FIELDS, locale });

  it('reads each cell as the server takes it: a figure, a yes or no and a day in the words of the language', () => {
    expect(read(['1.250,5', 'Sí', '2/1/2027', ' Lugo '], 'es')).toEqual({
      values: [{ field_id: 'w', value: '1250.5' }, { field_id: 'v', value: 'true' }, { field_id: 'd', value: '2027-01-02' }, { field_id: 'o', value: 'Lugo' }],
    });
    expect(read(['1,250.5', 'no', '1/2/2027', ''], 'en')).toEqual({
      values: [{ field_id: 'w', value: '1250.5' }, { field_id: 'v', value: 'false' }, { field_id: 'd', value: '2027-01-02' }],
    });
  });

  it('leaves the number and the day of an Excel as they come, and what it cannot read for the server to say', () => {
    expect(read(['1.125', 'maybe', '2027-01-02', ''], 'es', [true, false, false, false])).toEqual({
      values: [{ field_id: 'w', value: '1.125' }, { field_id: 'v', value: 'maybe' }, { field_id: 'd', value: '2027-01-02' }],
    });
    expect(read(['tres', '', 'mañana', ''], 'es').values).toEqual([{ field_id: 'w', value: 'tres' }, { field_id: 'd', value: 'mañana' }]);
  });

  it('a figure that reads two ways is said with both, under its field', () => {
    expect(read(['1.250', '', '', ''], 'es').reason).toMatch(/^Peso: .*1\.250.*1250.*1,25/);
  });
});
