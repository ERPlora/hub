// The Status column of the price lists' and the discount rules' tables: Active or Inactive as the row is, filtered by
// status (the active ones until the person picks another), and downloaded as whether the row is active.
import { describe, expect, it } from 'vitest';

import { DEFAULT_STATUS, statusColumn } from './status';

const t = (key: string): string => `«${key}»`;

describe('statusColumn', () => {
  const column = statusColumn<{ is_active: boolean }>('Status', t);

  it('paints Active or Inactive as the row is, in the status cell', () => {
    expect(column).toMatchObject({ key: 'status', label: 'Status', cell: 'status' });
    expect(column.format?.(undefined, { is_active: true })).toBe('«pricing.state.active»');
    expect(column.format?.(undefined, { is_active: false })).toBe('«pricing.state.inactive»');
  });

  it('filters by status and downloads whether the row is active, in the words of the screen', () => {
    expect(column.filter).toEqual({
      type: 'select',
      options: [
        { value: 'active', label: '«pricing.status.active»' },
        { value: 'inactive', label: '«pricing.status.inactive»' },
      ],
    });
    expect(column.exportKey).toBe('is_active');
    expect(column.exportOptions).toEqual([
      { value: 'true', label: '«pricing.state.active»' },
      { value: 'false', label: '«pricing.state.inactive»' },
    ]);
    expect(DEFAULT_STATUS).toBe('active');
  });
});
