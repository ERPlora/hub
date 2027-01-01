// «Delete zone?» (WORKBOOK «Zonas»; TABLE-F06): an empty zone only says what deleting does; a zone with
// tables says they must be moved or deleted first, and «Delete zone» is off. Deleting tells the page
// (`deleted`); a refusal stays in the dialog.
import { describe, expect, it } from 'vitest';

import { click, mountTable, settle } from '../__tests__/mount-table';
import { zoneRow } from '../__tests__/tables';
import type { ZoneOut } from '../../../../frontend/generated/operation-types/table';
import ZoneDeleteDialog from './ZoneDeleteDialog.vue';

async function dialog(zone: ZoneOut, answers: Record<string, [number, unknown]> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountTable(ZoneDeleteDialog, { props: { open: true, zone, testid: 'zones-delete' }, answers, locale });
  await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
  await settle();
  const submit = () => m.inDoc('zones-delete-submit') as HTMLElement & { disabled?: boolean };
  return { ...m, submit, closed: () => m.wrapper.props('open') === false };
}

describe('ZoneDeleteDialog', () => {
  it('deletes an empty zone and tells the page', async () => {
    const d = await dialog(zoneRow(), { '/api/table/zones/delete': [200, { id: 'z1' }] });
    expect(d.inDoc('zones-delete')?.getAttribute('aria-label')).toBe('Delete zone?');
    await click(d.submit());
    expect(d.sent().map((call) => [call.path, call.body])).toEqual([['/api/table/zones/delete', { id: 'z1' }]]);
    expect(d.wrapper.emitted('deleted')).toHaveLength(1);
    expect(d.closed()).toBe(true);
  });

  it.each([
    ['en', 'The zone leaves the plan and the lists.', /cannot be deleted|0 tables/],
    ['es', 'La zona sale del plano y de las listas.', /no se puede borrar|0 mesas/],
  ] as const)('an empty zone only says what deleting does (%s, hub#2534)', async (locale, impact, blocked) => {
    const d = await dialog(zoneRow(), {}, locale);
    expect(d.inDoc('zones-delete')?.textContent).toContain(impact);
    expect(d.inDoc('zones-delete')?.textContent).not.toMatch(blocked);
    expect(d.submit().disabled).toBeFalsy();
  });

  it('a zone with tables cannot be deleted', async () => {
    const d = await dialog(zoneRow({ table_count: 2 }), {}, 'es');
    expect(d.inDoc('zones-delete')?.textContent).toContain(
      '2 mesas en esta zona. Una zona con mesas no se puede borrar: mueve o borra antes sus mesas.',
    );
    expect(d.submit().disabled).toBe(true);
  });

  it.each([
    ['en', '1 table in this zone. A zone with tables cannot be deleted: move or delete it first.'],
    ['es', '1 mesa en esta zona. Una zona con mesas no se puede borrar: muévela o bórrala antes.'],
  ] as const)('a zone with one table says it in the singular (%s, hub#462)', async (locale, impact) => {
    const d = await dialog(zoneRow({ table_count: 1 }), {}, locale);
    expect(d.inDoc('zones-delete')?.textContent).toContain(impact);
    expect(d.submit().disabled).toBe(true);
  });

  it('a refusal stays in the dialog', async () => {
    const refusal = { error: { code: 'table.zone_has_tables', message: 'That zone still has tables.' } };
    const d = await dialog(zoneRow(), { '/api/table/zones/delete': [409, refusal] });
    await click(d.submit());
    expect(d.inDoc('zones-delete-error')?.textContent).toContain('That zone still has tables.');
    expect(d.closed()).toBe(false);
  });
});
