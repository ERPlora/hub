import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import { refusedWith } from './file-refusal';

describe('refusedWith', () => {
  it('says the screen’s sentence for the refusal and for each field it names, so a window takes it away once corrected', () => {
    const taken = new ApiError(409, 'base.file_exists', 'Server words', { name: 'Server words' });
    expect(refusedWith(taken, 'There is one with that name.')).toEqual({
      message: 'There is one with that name.',
      fields: { name: 'There is one with that name.' },
    });
  });

  it('a refusal of no field has only its sentence, and without a refusal there is none', () => {
    const offline = new ApiError(0, 'network_error', 'x');
    expect([refusedWith(offline, 'No connection.'), refusedWith(null, 'x')]).toEqual([{ message: 'No connection.', fields: {} }, null]);
  });
});
