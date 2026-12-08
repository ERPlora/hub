// Online orders → Settings → «Delivery zones» (ONLINE_ORDER-F13): every zone, live and by name, with its postal codes,
// its minimum order and its delivery charge («No minimum» and «Free» for 0). «+» adds one and Edit (the pencil) changes
// it in their window; Delete (the bin) asks first. With delivery on and no zone, the list says nobody can order
// delivery, with «Add zone».
import { EmptyState } from '@erplora/ui/components';
import { toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, offeredRowActions, openRow, pressRowAction } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { withMenu } from '../../../../base/frontend/__tests__/app-menu';
import type { DeliveryZoneOut } from '../operations';
import { click, flush, itFollowsTheListLive, type MountOptions, mountListPage, OWNER, page } from '../__tests__/mount-online-order';
import DeliveryZoneFormModal from './DeliveryZoneFormModal.vue';
import DeliveryZones from './DeliveryZones.vue';
import { layOutTables } from '../../../../frontend/testing/table-box';

const confirm = vi.hoisted(() => vi.fn());
vi.mock('@erplora/ui/components', async (original) => (await import('../__tests__/confirm')).componentsConfirmingWith(original, confirm));

const OP = 'online_order.delivery_zone.list';
const TESTID = 'online-order-zones';
const CENTRE: DeliveryZoneOut = { id: 'z1', name: 'Centre', postal_codes: ['28001', '28002'], min_order: 1500, delivery_fee: 250 };
const NORTH: DeliveryZoneOut = { id: 'z2', name: 'North', postal_codes: ['28034'], min_order: 0, delivery_fee: 0 };

const MANAGER = withMenu('online_order', { ...OWNER, permissions: ['online_order.manage_settings'] });

beforeEach(() => confirm.mockReset());

const setup = (options: MountOptions = {}) =>
  mountListPage<DeliveryZoneOut>(DeliveryZones, { testid: TESTID, op: OP }, { session: MANAGER, props: { deliveryOn: false }, ...options });

function form(s: Awaited<ReturnType<typeof setup>>) {
  const modal = s.wrapper.findComponent(DeliveryZoneFormModal);
  return { open: modal.props('open'), zone: modal.props('zone') };
}

describe('DeliveryZones: the list', () => {
  it('follows every zone with its postal codes, its minimum order and its delivery', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ limit: 100, offset: 0 }]);
    expect(s.inDoc('online-order-zones-title')?.textContent?.trim()).toBe('Delivery zones');
    expect(s.prop('loading')).toBe(true);
    await s.show([CENTRE, NORTH]);
    expect(s.prop('loading')).toBe(false);
    expect(s.prop<{ label: string }[]>('columns').map((c) => c.label)).toEqual([
      'Name',
      'Postal codes',
      'Minimum order',
      'Delivery charge',
    ]);
    const centre = s.cells(0);
    expect(centre.slice(0, 2)).toEqual(['Centre', '28001, 28002']);
    expect(centre[2]).toMatch(/15[.,]00/);
    expect(centre[3]).toMatch(/2[.,]50/);
    expect(s.cells(1).slice(0, 4)).toEqual(['North', '28034', 'No minimum', 'Free']);
  });

  describe('a narrower list', () => {
    afterEach(() => vi.restoreAllMocks());

    it('keeps the minimum order and the delivery charge beside the name; the postal codes leave first', async () => {
      layOutTables(540);
      const s = await setup();
      await s.show([CENTRE, NORTH]);
      expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Minimum order', 'Delivery charge']);
      expect(await openRow(s.wrapper, 'z1')).toEqual({ 'Postal codes': '28001, 28002' });
    });

    it('on a tablet every column fits', async () => {
      layOutTables(786);
      const s = await setup();
      await s.show([CENTRE, NORTH]);
      expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Postal codes', 'Minimum order', 'Delivery charge']);
    });
  });

  it('hands its table the whole list of zones', async () => {
    const s = await setup();
    await s.show([CENTRE, NORTH]);
    expect(s.prop('listQuery')).toEqual({ operation: OP, params: {} });
  });

  it('without zones says so', async () => {
    const s = await setup();
    expect(await s.emptySays()).toEqual(['No delivery zones yet', 'Add one for each area you deliver to, with its postal codes.']);
    expect(s.inDoc('online-order-zones-none')).toBeNull();
  });

  it('with delivery on and no zones, says nobody can order delivery, and «Add zone» opens the window', async () => {
    const s = await setup({ props: { deliveryOn: true } });
    await s.show([]);
    expect(s.wrapper.findComponent(EmptyState).exists()).toBe(false);
    expect(s.inDoc('online-order-zones-none')?.textContent).toContain('Without delivery zones, nobody can order for delivery.');
    await click(s.inDoc('online-order-zones-none-add'));
    expect(form(s)).toEqual({ open: true, zone: null });
  });

  it('with delivery on and a zone, says nothing of it', async () => {
    const s = await setup({ props: { deliveryOn: true } });
    await s.show([CENTRE]);
    expect(s.inDoc('online-order-zones-none')).toBeNull();
  });

  itFollowsTheListLive(setup, { op: OP, testid: TESTID, rows: [CENTRE], firstCell: 'Centre' });
});

describe('DeliveryZones: adding, changing and deleting', () => {
  it('«+» opens the window of a new zone', async () => {
    const s = await setup();
    await s.show([CENTRE]);
    expect(s.prop('addable')).toBe(true);
    expect(s.prop<{ add: string }>('labels').add).toBe('Add zone');
    s.table().vm.$emit('add');
    await flush();
    expect(form(s)).toEqual({ open: true, zone: null });
  });

  it('offers Edit and Delete on each zone; Edit opens its window', async () => {
    const s = await setup();
    await s.show([CENTRE]);
    expect(offeredRowActions(s.wrapper, 'z1')).toEqual(['edit', 'delete']);
    await pressRowAction(s.wrapper, 'z1', 'edit');
    await flush();
    expect(form(s)).toEqual({ open: true, zone: CENTRE });
  });

  it('«Delete» asks first and, confirmed, deletes the zone', async () => {
    confirm.mockResolvedValue(true);
    const s = await setup();
    await s.show([CENTRE]);
    s.answer(200, { id: 'z1' });
    await pressRowAction(s.wrapper, 'z1', 'delete');
    await flush();
    expect(confirm).toHaveBeenCalledWith({
      title: 'Delete the Centre zone?',
      message: 'Nobody will be able to order delivery to its postal codes. Orders already waiting keep their delivery charge.',
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/online_order/delivery_zones/delete', query: {}, body: { id: 'z1' } }]);
    expect(toastSuccess).toHaveBeenCalledWith('Centre zone deleted.');
  });

  it('a deletion not confirmed changes nothing', async () => {
    confirm.mockResolvedValue(false);
    const s = await setup();
    await s.show([CENTRE]);
    await pressRowAction(s.wrapper, 'z1', 'delete');
    await flush();
    expect(s.sent()).toEqual([]);
  });

  it('a refused deletion says why', async () => {
    confirm.mockResolvedValue(true);
    const s = await setup();
    await s.show([CENTRE]);
    s.answer(404, { error: { code: 'online_order.delivery_zone_not_found', message: 'This delivery zone does not exist.' } });
    await pressRowAction(s.wrapper, 'z1', 'delete');
    await flush();
    expect(toastError).toHaveBeenCalledWith('This delivery zone does not exist.');
  });
});

describe('DeliveryZones in Spanish', () => {
  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es', props: { deliveryOn: true } });
    expect(s.inDoc('online-order-zones-title')?.textContent?.trim()).toBe('Zonas de reparto');
    await s.show([]);
    expect(s.inDoc('online-order-zones-none')?.textContent).toContain('Sin zonas de reparto, nadie puede encargar a domicilio.');
    expect(s.inDoc('online-order-zones-none-add')?.textContent?.trim()).toBe('Añadir zona');
    await s.result(OP, page([CENTRE, NORTH], 2, 100, 0), {}, 2);
    expect(s.prop<{ label: string }[]>('columns').map((c) => c.label)).toEqual(['Nombre', 'Códigos postales', 'Pedido mínimo', 'Envío']);
    expect(s.cells(1).slice(2, 4)).toEqual(['Sin mínimo', 'Gratis']);
    confirm.mockResolvedValue(false);
    await pressRowAction(s.wrapper, 'z1', 'delete');
    await flush();
    expect(confirm).toHaveBeenCalledWith(expect.objectContaining({ title: '¿Eliminar la zona Centre?', confirmLabel: 'Eliminar' }));
  });
});
