// Test fixture of the printing app: a printer as the server lists it, «Till» on the network at 192.168.1.50:9100 with
// 80 mm paper, printing receipts as an image (raster, CP858, table 19) and cutting at the end, unless told otherwise.
import type { PrinterOut } from '../../../../frontend/generated/operation-types/printing';

export const printer = (id: string, more: Partial<PrinterOut> = {}): PrinterOut => ({
  id,
  name: 'Till',
  kind: 'network',
  address: '192.168.1.50',
  port: 9100,
  paper_width: 80,
  usage: 'receipt',
  is_active: true,
  print_mode: 'graphic',
  graphic_command: 'raster',
  encoding: 'cp858',
  code_table: 19,
  auto_cut: true,
  target: 'network:192.168.1.50:9100',
  oldest_pending_at: null,
  state: 'ready',
  pending: 0,
  last_printed_at: null,
  last_failed_at: null,
  last_error: '',
  last_error_text: '',
  created_at: '2026-10-14T08:00:00Z',
  ...more,
});
