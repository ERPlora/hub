// Sales & POS → Sell: the till's windows that read live while open (who serves, «Choose table» and the pre-bill) are out
// of the page while closed, and leave it only once Ionic has closed them: taken out first, the till would stay hidden
// from a screen reader until a reload.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { expectClosedBeforeLeaving } from '../../../../base/frontend/__tests__/window-leaves';
import { click, MANAGER, settle } from '../__tests__/mount-sale';
import { posWithCheck } from '../__tests__/pos-with-check';
import PosCart from '../components/pos/PosCart.vue';
import PrebillModal from '../components/pos/PrebillModal.vue';
import StaffPicker from '../components/pos/StaffPicker.vue';
import TablePicker from '../components/pos/TablePicker.vue';
import { line, memoryStorage, order } from '../components/pos/__tests__/fixtures';

beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
afterEach(() => vi.unstubAllGlobals());

const CHECK = order({ id: 'o1', lines: [line({ id: 'l1', product_id: 'p1' })] });
const TABLE_PERMISSIONS = ['table.view_table', 'table.add_session', 'table.view_session', 'table.change_session'];
const WITH_TABLES = { ...MANAGER, permissions: [...MANAGER.permissions, ...TABLE_PERMISSIONS], apps: [{ label: 'table', state: 'on' as const }] };

describe('PosPage: a window leaves the till only once it has closed', () => {
  it('«Who serves», closed with its ✕ or by choosing someone', async () => {
    const s = await posWithCheck(CHECK);
    expect(s.wrapper.findComponent(StaffPicker).exists()).toBe(false);
    await click(s.find('pos-staff-chip').element);
    await expectClosedBeforeLeaving(s.wrapper, StaffPicker, () => click(s.find('pos-staff-close').element));
    await click(s.find('pos-staff-chip').element);
    expect(s.wrapper.findComponent(StaffPicker).props('mode')).toBe('check');
    await expectClosedBeforeLeaving(s.wrapper, StaffPicker, () => s.wrapper.findComponent(StaffPicker).vm.$emit('choose', { id: 's9', name: 'Lucia' }));
  });

  it('«Choose table»', async () => {
    const s = await posWithCheck(CHECK, { session: WITH_TABLES });
    expect(s.wrapper.findComponent(TablePicker).exists()).toBe(false);
    await click(s.find('pos-table-trigger').element);
    await expectClosedBeforeLeaving(s.wrapper, TablePicker, () => click(s.find('pos-table-close').element));
  });

  it('the pre-bill', async () => {
    const s = await posWithCheck(CHECK);
    expect(s.wrapper.findComponent(PrebillModal).exists()).toBe(false);
    s.wrapper.findComponent(PosCart).vm.$emit('prebill');
    await settle();
    await expectClosedBeforeLeaving(s.wrapper, PrebillModal, () => click(s.find('pos-prebill-close').element));
  });
});
