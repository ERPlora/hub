// hub#2253: the week said in one sentence («abrimos de martes a domingo de 12:00 a 23:30 y cerramos los lunes») asked
// for one card a day, seven in a row. Now it is one write of several days, and its one card says each run of days with
// the same hours on one line, by their names. End to end with the stack's SaaS gateway and the e2e's provider
// (assistant-provider.ts, `E2E-ASK <tool> <JSON>`): the SaaS must be seeded with it (README of this folder, «El
// asistente»). Accepted, the week is saved as the card said; the week the business had is put back afterwards.
// flow: SCHEDULE-F14 BASE-F97
import { expect, test } from '@playwright/test';

import { cardSpec, fieldsOf, literally, VIEWPORTS } from './assistant-card-helpers';
import { captureStill, card, decide, openPanelAtTheDesk, ownerIn } from './assistant-panel';
import { api } from './hub-api';
import { horizontalOverflow } from './page-on-view';
import { cleanupExceptions, restoreWeek, snapshotWeek } from './schedule-helpers';
import { A } from './stack';

const NOON = [{ open_time: '12:00', close_time: '23:30' }];
const WEEK = { days: [{ weekday: 0, is_closed: true }, ...[1, 2, 3, 4, 5, 6].map((weekday) => ({ weekday, intervals: NOON }))] };
const THIN = ' ';

/** What the card says of that week, by its language. */
const SAID = {
  es: { week: 'Semana', line: `Cambiar en Horarios: Lunes · Cerrado, Martes${THIN}–${THIN}Domingo · 12:00–23:30` },
  en: { week: 'Week', line: `Change in Schedules: Monday · Closed, Tuesday${THIN}–${THIN}Sunday · 12:00${THIN}–${THIN}11:30 PM` },
};

type Week = { confirmed: boolean; days: { weekday: number; is_closed: boolean; intervals: { open_time: string; close_time: string }[] }[] };

cardSpec(['schedule'], cleanupExceptions);

for (const language of ['es', 'en'] as const) {
  test(`schedule-assistant-week-card — in ${language}, the week said at once is one card, each run of days on one line`, async ({ browser }) => {
    const before = snapshotWeek();
    const [context, page] = await ownerIn(browser, language);
    try {
      await openPanelAtTheDesk(page);
      const fields = await fieldsOf(page, 'schedule__week__set_days', WEEK);
      const week = fields.find((field) => field.name === 'days');
      expect([week?.label, week?.named]).toEqual([SAID[language].week, true]);
      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await expect(card(page)).toContainText(literally(SAID[language].line));
        expect(await horizontalOverflow(page)).toBe(0);
        await captureStill(page, `hub-2253-week-${language}-${vp.label}`);
      }
      await page.setViewportSize({ width: 1440, height: 900 });

      // Accepted once, every day is saved: Monday closed, Tuesday to Sunday from 12:00 to 23:30.
      await decide(page, 'submit');
      await expect
        .poll(async () => (await api<Week>(context, A, 'GET', '/schedule/week')).data.days.map((day) => [day.weekday, day.is_closed, day.intervals.length]).sort(([a], [b]) => Number(a) - Number(b)))
        .toEqual([[0, true, 0], ...[1, 2, 3, 4, 5, 6].map((weekday) => [weekday, false, 1])]);
      const saved = await api<Week>(context, A, 'GET', '/schedule/week');
      expect(saved.data.confirmed).toBe(true);
      expect(saved.data.days.find((day) => day.weekday === 6)?.intervals).toEqual([{ open_time: '12:00:00', close_time: '23:30:00' }]);
    } finally {
      await context.close();
      restoreWeek(before);
    }
  });
}
