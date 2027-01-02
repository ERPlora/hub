import type { BlockOut, ReportOut, ReportRowOut, SourceInfoOut } from '../../../../frontend/generated/operation-types/reports';

export const SOURCES: SourceInfoOut[] = [
  { key: 'sales', label: 'Sales', operation: 'sale.sale.list', dated: true, columns: ['number', 'total'] },
  { key: 'sale_lines', label: 'Sale lines', operation: 'sale.sale_line.list', dated: true, columns: ['name', 'quantity'] },
  { key: 'products', label: 'Products', operation: 'inventory.product.list', dated: false, columns: ['name', 'price'] },
];

export function reportRow(id = 'r1', title = 'November review'): ReportRowOut {
  return {
    id,
    title,
    blocks: 2,
    period: 'this_month',
    saved_at: '2026-12-05T09:00:00Z',
    saved_by: 'Ana',
    updated_at: '2026-12-05T09:00:00Z',
    calculated_at: '2026-12-05T10:00:00Z',
  };
}

export function block(id = 'b1'): BlockOut {
  return {
    id,
    report_id: 'r1',
    position: 1,
    request: 'Sales this month',
    sources: [{ key: 'sales', label: 'Sales', params: { status: 'completed' }, shown: [], dates: [] }],
    chart: '',
    pinned: false,
    result: {
      status: 'done',
      outputs: [
        { type: 'text', text: 'Sales are up.' },
        { type: 'figure', label: 'Sales', value: 1200.5, format: 'currency' },
        { type: 'chart', kind: 'line', title: 'Sales by day', labels: ['Mon', 'Tue'], values: [500, 700.5], format: 'number' },
      ],
      error: null,
      duration_ms: 20,
      corrected: false,
      calculated_at: '2026-12-05T10:00:00Z',
    },
  };
}

export function report(id = 'r1'): ReportOut {
  return {
    id,
    title: 'November review',
    saved: true,
    sources: [{ key: 'sales', label: 'Sales', params: { status: 'completed' }, shown: ['Status: Completed'], dates: [] }],
    period: 'this_month',
    period_from: null,
    period_to: null,
    updated_at: '2026-12-05T09:00:00Z',
    blocks: [block()],
  };
}

export const CURRENCY_LIST_ITEMS = [
  { label: 'Mon', value: 500, text: '€500.00' },
  { label: 'Tue', value: 700.5, text: '€700.50' },
];

export const EMPTY_PAGE = { rows: [], total: 0, limit: 50, offset: 0 };
export const PAGE = { rows: [reportRow()], total: 1, limit: 50, offset: 0 };
