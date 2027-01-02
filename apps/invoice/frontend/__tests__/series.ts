// A numbering series of the Series screen's tests, its id its code.
import type { SeriesOut } from '../../../../frontend/generated/operation-types/invoice';

export const series = (code: string, over: Partial<SeriesOut> = {}): SeriesOut => ({
  id: code,
  code,
  name: code,
  display_name: code,
  invoice_type: 'F1',
  year: 2026,
  prefix: code,
  format: '',
  current_number: 0,
  next_number: `${code}-2026-000001`,
  format_locked: false,
  is_active: true,
  is_default: false,
  ...over,
});
