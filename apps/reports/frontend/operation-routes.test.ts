// Reports' entries of the hub's op → route map (frontend/generated/operations.json, written by hand): the
// twenty-three routed operations of apps/reports/api.py, queries by GET and commands by POST; keeping a calculation
// has no route.
import { describe, expect, it } from 'vitest';

import { OPERATION_ROUTES } from '../../../frontend/generated/operation-routes';

describe('reports operation routes', () => {
  it('binds the twenty-three routed reports operations to apps/reports/api.py', () => {
    const reports = Object.fromEntries(Object.entries(OPERATION_ROUTES).filter(([op]) => op.startsWith('reports.')));
    expect(reports).toEqual({
      'reports.report.list': { method: 'get', path: '/api/reports/reports' },
      'reports.report.detail': { method: 'get', path: '/api/reports/reports/detail' },
      'reports.source.list': { method: 'get', path: '/api/reports/sources' },
      'reports.tool.list': { method: 'get', path: '/api/reports/tools' },
      'reports.report.pdf': { method: 'get', path: '/api/reports/reports/pdf' },
      'reports.report.excel': { method: 'get', path: '/api/reports/reports/excel' },
      'reports.report.notebook': { method: 'get', path: '/api/reports/reports/notebook' },
      'reports.block.csv': { method: 'get', path: '/api/reports/blocks/csv' },
      'reports.report.create': { method: 'post', path: '/api/reports/reports' },
      'reports.report.save': { method: 'post', path: '/api/reports/reports/save' },
      'reports.report.rename': { method: 'post', path: '/api/reports/reports/rename' },
      'reports.report.set_period': { method: 'post', path: '/api/reports/reports/period' },
      'reports.report.duplicate': { method: 'post', path: '/api/reports/reports/duplicate' },
      'reports.report.delete': { method: 'post', path: '/api/reports/reports/delete' },
      'reports.block.run': { method: 'post', path: '/api/reports/blocks/run' },
      'reports.block.recalculate': { method: 'post', path: '/api/reports/blocks/recalculate' },
      'reports.block.set_chart': { method: 'post', path: '/api/reports/blocks/chart' },
      'reports.block.duplicate': { method: 'post', path: '/api/reports/blocks/duplicate' },
      'reports.block.move': { method: 'post', path: '/api/reports/blocks/move' },
      'reports.block.delete': { method: 'post', path: '/api/reports/blocks/delete' },
      'reports.block.pinned': { method: 'get', path: '/api/reports/blocks/pinned' },
      'reports.block.pin': { method: 'post', path: '/api/reports/blocks/pin' },
      'reports.block.unpin': { method: 'post', path: '/api/reports/blocks/unpin' },
    });
  });
});
