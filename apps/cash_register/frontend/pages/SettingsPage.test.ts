// Cash register → Settings (CASH_REGISTER-F01, F02): the drawer settings and the drawers, in the reading
// width of a settings page, under the app's tabs. Whoever lacks `cash_register.manage_settings` sees them
// blocked.
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itReleasesOnLeave } from '../../../../base/frontend/__tests__/page-view';
import { EMPLOYEE, ionToggle, mountCash } from '../__tests__/mount-cash-register';
import RegistersCard from '../components/RegistersCard.vue';
import SettingsCard from '../components/SettingsCard.vue';
import SettingsPage from './SettingsPage.vue';

const FACTORY = {
  enable_cash_register: true,
  require_opening_balance: false,
  require_closing_balance: true,
  allow_negative_balance: false,
  require_blind_count: false,
  auto_close_enabled: false,
  auto_close_time: '04:00',
  updated_at: null,
};

describe('SettingsPage', () => {
  it('is Cash register’s settings page, with its tabs, the settings and the drawers', async () => {
    const m = await mountCash(SettingsPage, { path: '/cash_register/settings' });
    const page = m.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Cash register');
    expect(page.props('contentLayout')).toBe('detail');
    expect((page.props('tabs') as Array<{ id: string }>).map((tab) => tab.id)).toEqual(['sessions', 'settings']);
    expect(m.wrapper.findComponent(SettingsCard).props('editable')).toBe(true);
    expect(m.wrapper.findComponent(RegistersCard).props('editable')).toBe(true);
  });

  it('the employee reads them blocked', async () => {
    const m = await mountCash(SettingsPage, { path: '/cash_register/settings', session: EMPLOYEE });
    expect(m.wrapper.findComponent(SettingsCard).props('editable')).toBe(false);
    expect(m.wrapper.findComponent(RegistersCard).props('editable')).toBe(false);
  });

  itReleasesOnLeave(async () => {
    const m = await mountCash(SettingsPage, { path: '/cash_register/settings' });
    await m.live();
    await m.result('cash_register.settings.get', { ...FACTORY });
    const blind = () => m.inDoc('cash-register-setting-require_blind_count') as (Element & { checked?: boolean }) | null;
    return { ...m, change: () => ionToggle(blind(), true), shown: () => blind()?.checked };
  }, 'a setting changed and discarded on the way out is back as saved when the settings are opened again');
});
