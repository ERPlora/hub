// The plan's «+» (WORKBOOK «Plano de sala»; TABLE-F01, F02): «Add», with Zone («New zone…») and «Add zone»
// — the new zone goes last and becomes the chosen one —, and «Table number» («Auto-numbered» when left
// empty) with «Add table», off while there is no zone. Each action owns its field; a refusal stays here.
import { describe, expect, it } from 'vitest';

import { click, ionValue, mountTable, settle } from '../__tests__/mount-table';
import { tableRow, zoneRow } from '../__tests__/tables';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import AddModal from './AddModal.vue';

type Control = HTMLElement & { placeholder?: string; disabled?: boolean; errorText?: string };

async function add(zoneId: string | null, answers: Record<string, [number, unknown]> = {}) {
  const m = await mountTable(AddModal, { props: { open: false, zoneId }, answers });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.wrapper.setProps({ open: true });
  await settle();
  const field = (name: string) => m.inDoc(`table-add-${name}`) as Control;
  return { ...m, field, closed: () => m.wrapper.props('open') === false };
}

describe('AddModal', () => {
  it('adds a zone, which becomes the chosen one', async () => {
    const a = await add(null, { '/api/table/zones': [201, zoneRow({ id: 'z7', name: 'Terrace' })] });
    expect(a.inDoc('table-add')?.getAttribute('aria-label')).toBe('Add');
    expect(await markedOnPress(a.field('zone-submit'))).toEqual(['name']);
    await ionValue(a.field('zone-name'), 'Terrace', 'ionInput');
    await click(a.field('zone-submit'));
    expect(a.sent().map((call) => [call.path, call.body])).toEqual([['/api/table/zones', { name: 'Terrace' }]]);
    expect(a.wrapper.emitted('zone')?.[0]).toEqual(['z7']);
    expect(a.closed()).toBe(true);
  });

  it('adds a table to the chosen zone, numbered by the server when left empty, and says so without a zone', async () => {
    const off = await add(null);
    expect(await markedOnPress(off.field('table-submit'))).toEqual(['name']);
    const a = await add('z1', { '/api/table/tables': [201, tableRow()] });
    expect(a.field('table-number').placeholder).toBe('Auto-numbered');
    await click(a.field('table-submit'));
    expect(a.sent().map((call) => call.body)).toEqual([{ zone_id: 'z1', attempt_key: expect.stringMatching(/^table-/) }]);
    expect(a.closed()).toBe(true);
    const named = await add('z1', { '/api/table/tables': [201, tableRow()] });
    await ionValue(named.field('table-number'), 'T1', 'ionInput');
    await click(named.field('table-submit'));
    expect(named.sent().map((call) => call.body)).toEqual([{ zone_id: 'z1', number: 'T1', attempt_key: expect.stringMatching(/^table-/) }]);
  });

  it('a refused field it does not mark is said on top, with no promise of marks (hub#833)', async () => {
    const refusal = { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { capacity: 'Refused seats.' } } };
    const a = await add('z1', { '/api/table/tables': [422, refusal] });
    await ionValue(a.field('table-number'), '1', 'ionInput');
    await click(a.field('table-submit'));
    expect(a.field('error').textContent).toContain('Refused seats.');
    expect(a.field('error').textContent).not.toContain('Check the highlighted details.');
    expect(a.closed()).toBe(false);
  });

  it.each([
    ['table-number', 'table-submit', '/api/table/tables', 'number', 'table.number_taken', 'There is already a table with that number in this zone.'],
    ['zone-name', 'zone-submit', '/api/table/zones', 'name', 'table.zone_name_taken', 'There is already a zone with that name.'],
  ])('%s: one another has is refused under it, until it is corrected', async (field, submit, path, key, code, taken) => {
    const a = await add('z1', { [path]: [409, { error: { code, message: taken, fields: { [key]: taken } } }] });
    await ionValue(a.field(field), '1', 'ionInput');
    await click(a.field(submit));
    expect([a.field(field).errorText, a.field('error')?.textContent ?? null]).toEqual([taken, null]);
    expect(a.closed()).toBe(false);
    a.field(field).dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect([a.field(field).errorText || '', a.field('error')?.textContent ?? null]).toEqual(['', null]);
  });
});

describe('AddModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const a = await add('z1');
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => a.inDoc('table-add'),
      change: () => ionValue(a.field('zone-name'), 'Terrace', 'ionInput'),
      restore: () => ionValue(a.field('zone-name'), '', 'ionInput'),
    });
  });
});
