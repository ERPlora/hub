// The lists of VeriFactu hand their tables the query they read with (BASE-F138): Records, Events and «Latest records at
// the AEAT» download the whole list with the search, the filters and the order they have set, each state, type and
// environment in the reader's words. The send queue (Contingency) is a working view of records Records downloads: it
// offers no download.
import { DataTable, type DataTableExportColumn } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountVerifactu } from '../__tests__/mount-verifactu';
import type { ConfigOut } from '../../../../frontend/generated/operation-types/verifactu';
import ContingencyPage from './ContingencyPage.vue';
import EventsPage from './EventsPage.vue';
import RecordsPage from './RecordsPage.vue';
import RecoveryPage from './RecoveryPage.vue';

async function mounted(page: Component, path: string) {
  const exportList = vi.fn(async () => undefined);
  const m = await mountVerifactu(page, { path, provide: provideListTools({ exportList }) });
  await m.live();
  async function emit(name: string, ...args: unknown[]) {
    m.wrapper.findComponent(DataTable as unknown as Component).vm.$emit(name, ...args);
    await flush();
  }
  return { ...m, emit, exportList };
}

const optionsOf = (columns: DataTableExportColumn[], key: string) => columns.find((column) => column.key === key)?.options;

describe('VeriFactu lists: «Download»', () => {
  it('Records downloads with its filters, its search and its order, its states and environments in words', async () => {
    const s = await mounted(RecordsPage, '/verifactu/records');
    await s.emit('update:filters', { status: 'rejected', environment: 'production', issue_date_from: '2026-10-01' });
    await s.emit('update:search', ' TICKET ');
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'verifactu.record.list',
      params: { status: 'rejected', environment: 'production', issue_date_from: '2026-10-01', search: 'TICKET', sort: 'created_at', dir: 'desc' },
    });
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const request = await downloadList(s.wrapper, 'pdf');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(optionsOf(request.columns, 'status')).toMatchObject({ rejected: 'Rejected', accepted: 'Accepted' });
    expect(optionsOf(request.columns, 'environment')).toMatchObject({ production: 'Production', testing: 'Testing (AEAT test)' });
    expect(optionsOf(request.columns, 'record_type')).toMatchObject({ alta: 'Registration', anulacion: 'Cancellation' });
  });

  it('Events downloads with its severity and its type, both in words', async () => {
    const s = await mounted(EventsPage, '/verifactu/events');
    await s.emit('update:filters', { severity: 'error' });
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'verifactu.event.list', params: { severity: 'error', sort: 'created_at', dir: 'desc' } });
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(optionsOf(request.columns, 'severity')).toMatchObject({ error: 'Error', critical: 'Critical' });
    expect(optionsOf(request.columns, 'kind')).toMatchObject({ chain_broken: 'Chain broken' });
  });

  it('«Latest records at the AEAT» downloads under its own title, the AEAT’s states in words', async () => {
    const s = await mounted(RecoveryPage, '/verifactu/recovery');
    await s.result('verifactu.config.get', { environment: 'testing', issuer_nif: 'B12345674', issuer_name: 'Ana SL' } as unknown as ConfigOut);
    await s.emit('update:filters', { state: 'Anulado' });
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'verifactu.aeat_record.list', params: { state: 'Anulado', sort: 'generated_on', dir: 'desc' } });
    const request = await downloadList(s.wrapper, 'csv');
    expect(request.title).toBe('Latest records at the AEAT');
    expect(optionsOf(request.columns, 'state')).toEqual({ Correcto: 'Registered', AceptadoConErrores: 'Accepted with errors', Anulado: 'Cancelled' });
  });

  it('the send queue offers no download', async () => {
    const s = await mounted(ContingencyPage, '/verifactu/contingency');
    expect(listQueryOf(s.wrapper)).toBeUndefined();
    expect(offeredListTools(s.wrapper)).toEqual([]);
  });
});
