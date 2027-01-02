// Printing → Settings (PRINTING-F06): the ticket settings and each role's printer, in the reading width of
// a settings page, under the app's tabs. Whoever lacks `printing.manage_settings` sees them blocked.
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { inOutlet, itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import { EMPLOYEE, ionToggle, MANAGER, mountPrinting } from '../__tests__/mount-printing';
import SettingsCard from '../components/SettingsCard.vue';
import type { SettingsOut } from '../../../../frontend/generated/operation-types/printing';
import SettingsPage from './SettingsPage.vue';

const SAVED: SettingsOut = {
  print_receipt_on_sale: true,
  open_drawer_on_sale: false,
  print_logo: true,
  any_device_prints_receipts: true,
  receipt_copies: 1,
  receipt_printer_id: null,
  kitchen_printer_id: null,
  bar_printer_id: null,
  label_printer_id: null,
  updated_at: null,
};

describe('SettingsPage', () => {
  it('is Printing’s settings page, with its tabs and the settings', async () => {
    const m = await mountPrinting(SettingsPage, { path: '/printing/settings' });
    const page = m.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Printing');
    expect(page.props('contentLayout')).toBe('detail');
    expect((page.props('tabs') as Array<{ id: string }>).map((tab) => tab.id)).toEqual(['printers', 'devices', 'jobs', 'settings']);
    expect(m.wrapper.findComponent(SettingsCard).props('editable')).toBe(true);
  });

  it('the manager changes them; the employee reads them blocked', async () => {
    const manager = await mountPrinting(SettingsPage, { path: '/printing/settings', session: MANAGER });
    expect(manager.wrapper.findComponent(SettingsCard).props('editable')).toBe(true);
    const employee = await mountPrinting(SettingsPage, { path: '/printing/settings', session: EMPLOYEE });
    expect(employee.wrapper.findComponent(SettingsCard).props('editable')).toBe(false);
  });
});

describe('SettingsPage (PRINTING-F06, BASE-F05): left with a change discarded', () => {
  itReleasesOnLeave(async () => {
    const m = await mountPrinting(inOutlet(SettingsPage), { path: '/printing/settings' });
    await m.live();
    await m.result('printing.settings.get', SAVED);
    const drawer = () => m.inDoc('printing-setting-open_drawer_on_sale') as (Element & { checked?: boolean }) | null;
    return { ...m, wrapper: m.wrapper.findComponent(SettingsPage), change: () => ionToggle(drawer(), true), shown: () => drawer()?.checked };
  });
});
