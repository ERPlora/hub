import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import { refusalWithFields } from './refusal-fields';

describe('refusalWithFields', () => {
  it('keeps the message, the code and the status of a command’s refusal with the new fields', () => {
    const refusal = new ApiError(409, 'expense.supplier_exists', 'There is already a supplier with that tax ID.');
    expect(refusalWithFields(refusal, { tax_id: refusal.message })).toEqual({
      message: 'There is already a supplier with that tax ID.',
      code: 'expense.supplier_exists',
      status: 409,
      fields: { tax_id: 'There is already a supplier with that tax ID.' },
    });
  });

  it('replaces the fields the refusal came with', () => {
    const refusal = new ApiError(422, 'invalid_payload', 'Check the marked fields.', { staff_id: 'Pick a professional.' });
    expect(refusalWithFields(refusal, { staff: 'Pick a professional.' }).fields).toEqual({ staff: 'Pick a professional.' });
  });

  it('keeps the message of a refusal that has no code nor status', () => {
    expect(refusalWithFields({ message: 'Too long.' }, { name: 'Too long.' })).toEqual({ message: 'Too long.', fields: { name: 'Too long.' } });
  });
});
