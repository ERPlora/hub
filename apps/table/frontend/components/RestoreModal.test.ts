// «Seat again» a parked check (WORKBOOK «Sesiones»; TABLE-F24): the tables free right now (available or
// reserved, in service), live, to pick one; «Seat» seats it there. With none free, it says so.
import { describe, expect, it } from 'vitest';

import { click, ionValue, mountTable, page, settle } from '../__tests__/mount-table';
import { occupied, reservedByTwo, sessionRow, SETTINGS, tableRow } from '../__tests__/tables';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import RestoreModal from './RestoreModal.vue';

const OP = 'table.table.list';
type Control = HTMLElement & { value?: unknown; disabled?: boolean };

async function restore(answers: Record<string, [number, unknown]> = {}) {
  const parked = sessionRow({ id: 's9', status: 'parked', table_id: null, table_number: null });
  const m = await mountTable(RestoreModal, { props: { open: true, session: parked, timeZone: SETTINGS.timezone }, answers });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await m.live();
  const field = (name: string) => m.inDoc(`table-restore-${name}`) as Control;
  return { ...m, field, closed: () => m.wrapper.props('open') === false };
}

describe('RestoreModal', () => {
  it('offers the free tables in service and seats the check at the one picked', async () => {
    const r = await restore({ '/api/table/sessions/restore': [200, sessionRow()] });
    expect(r.params(OP)).toEqual([{ in_service: true, sort: 'number', limit: 100 }]);
    const free = tableRow({ id: 't6', number: '6', zone_name: 'Terrace' });
    const reserved = tableRow({ id: 't7', number: '7', status: 'reserved' });
    await r.result(OP, page([free, reserved, occupied({ id: 't8', number: '8' })], 3, 100));
    await settle();
    const options = [...r.field('table').querySelectorAll('ion-select-option')].map((o) => o.textContent?.trim());
    expect(options).toEqual(['6 · Terrace', '7 · Dining room']);
    expect(await markedOnPress(r.field('submit'))).toEqual(['table_id']);
    await ionValue(r.field('table'), 't6');
    await click(r.field('submit'));
    expect(r.sent().map((call) => [call.path, call.body])).toEqual([['/api/table/sessions/restore', { id: 's9', table_id: 't6' }]]);
    expect(r.closed()).toBe(true);
  });

  it('a refused table is said under it', async () => {
    const refusal = { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { table_id: 'Refused table.' } } };
    const r = await restore({ '/api/table/sessions/restore': [422, refusal] });
    await r.result(OP, page([tableRow({ id: 't6', number: '6' })], 1, 100));
    await settle();
    await ionValue(r.field('table'), 't6');
    await click(r.field('submit'));
    expect((r.field('table') as HTMLElement & { errorText?: string }).errorText).toBe('Refused table.');
    expect(r.closed()).toBe(false);
  });

  it('with no free table, says so', async () => {
    const r = await restore();
    await r.result(OP, page([occupied()], 1, 100));
    await settle();
    expect(r.field('none').textContent).toContain('No free table right now.');
  });
});

describe('RestoreModal: a table Reserved by reservations (TABLE-F28)', () => {
  const RESTORE = '/api/table/sessions/restore';

  async function atReserved(answer: [number, unknown] = [200, sessionRow()]) {
    const r = await restore({ [RESTORE]: answer });
    await r.result(OP, page([reservedByTwo({ id: 't7', number: '7' })], 1, 100));
    await settle();
    await ionValue(r.field('table'), 't7');
    await click(r.field('submit'));
    return { ...r, asked: () => r.sent().map((call) => [call.path, call.body]) };
  }

  it('asks whose party it is before seating anything', async () => {
    const r = await atReserved();
    expect(r.asked()).toEqual([]);
    expect(r.field('party-question').textContent).toContain('Whose party is it?');
    expect(r.field('party-r-ana').textContent).toContain('Ana · 7:00 PM · 2 pax');
    expect(r.field('submit')).toBeNull();
    expect(r.closed()).toBe(false);
  });

  it('seats it for the reservation picked, or as a walk-in', async () => {
    const forBea = await atReserved();
    await click(forBea.field('party-r-bea'));
    expect(forBea.asked()).toEqual([[RESTORE, { id: 's9', table_id: 't7', reservation_id: 'r-bea' }]]);
    expect(forBea.closed()).toBe(true);
    const walkIn = await atReserved();
    await click(walkIn.field('party-walk-in'));
    expect(walkIn.asked().at(-1)).toEqual([RESTORE, { id: 's9', table_id: 't7', walk_in: true }]);
  });

  it('a refusal goes back to the tables, with the reason, to pick another', async () => {
    const r = await atReserved([409, { error: { code: 'table.table_not_available', message: 'Table out of service.' } }]);
    await click(r.field('party-r-ana'));
    expect(r.field('table')).not.toBeNull();
    expect(r.inDoc('table-restore')?.textContent).toContain('Table out of service.');
    expect(r.closed()).toBe(false);
  });
});

describe('RestoreModal: closing with a table chosen and not restored (BASE-F05)', () => {
  it('as opened closes; a change asks «Discard changes?»; back as opened closes again', async () => {
    const r = await restore();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => r.inDoc('table-restore'),
      change: () => ionValue(r.field('table'), 't6'),
      restore: () => ionValue(r.field('table'), ''),
    });
  });
});
