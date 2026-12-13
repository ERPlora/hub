import { describe, expect, it } from 'vitest';

import { statusIcon, statusTone } from './status';

describe('the colour of an order’s state', () => {
  it('is amber while pending, green once invoiced and grey once cancelled', () => {
    expect([statusTone('pending'), statusTone('invoiced'), statusTone('cancelled')]).toEqual(['warning', 'success', 'neutral']);
    expect([statusIcon('pending'), statusIcon('invoiced'), statusIcon('cancelled')]).toEqual(['ion:time-outline', 'ion:checkmark-circle-outline', 'ion:close-circle-outline']);
  });
});
