// The workplace's coordinates in the time clock's Settings take a negative sign from the ± button at the end of each
// field (apps/attendance/WORKBOOK.md ATTENDANCE-F04, step 3): an iPhone's decimal keyboard has no minus, and almost all
// of Spain lies west of Greenwich. In Spanish and in the three sizes, a longitude typed «3,7038» and its ± tapped is
// «-3,7038», and that is what the business keeps. Each test starts with no settings saved, and the file leaves none.
// flow: ATTENDANCE-F04
import { expect, test } from '@playwright/test';

import { noSettingsForTheFile } from './attendance-helpers';
import { capture } from './captures';
import { api } from './hub-api';
import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { noHorizontalScroll, VIEWPORTS } from './schedule-helpers';
import { A } from './stack';

type Settings = { workplace_lat: number | null; workplace_lng: number | null };

noSettingsForTheFile();

for (const vp of VIEWPORTS) {
  test(`ATTENDANCE-F04 at ${vp.label}: the ± at the end of a coordinate writes its minus, and the business keeps it`, async ({ browser }) => {
    psql('delete from attendance_attendancesettings');
    const { context, page } = await signedInSpanish(browser, { width: vp.width, height: vp.height }, '/attendance/settings');
    try {
      await saveSessionForTheSweep(context);
      const view = shown(page);
      const lat = view.locator('[data-testid=attendance-settings-workplace_lat] input');
      const lng = view.locator('[data-testid=attendance-settings-workplace_lng] input');
      await lat.fill('40,4168');
      await lng.fill('3,7038');
      // Ionic hands the label to the button inside the ion-button: that is the one a screen reader names.
      const sign = view.locator('[data-testid=attendance-settings-workplace_lng-sign]').getByRole('button', { name: 'Cambiar el signo' });
      await expect(sign).toBeVisible();
      await sign.click();
      await expect(lng).toHaveValue('-3,7038');
      await view.locator('[data-testid=attendance-settings-save]').click();
      await expect(view.locator('[data-testid=attendance-settings-saved]')).toContainText('Ajustes guardados.');
      const saved = await api<Settings>(context, A, 'GET', '/attendance/settings');
      expect([saved.data.workplace_lat, saved.data.workplace_lng]).toEqual([40.4168, -3.7038]);
      await noHorizontalScroll(page, vp.label);
      await capture(page, `FIX-HUB-ATTENDANCE-COORDINATE-SIGN-${vp.label}`);
    } finally {
      await context.close();
    }
  });
}
