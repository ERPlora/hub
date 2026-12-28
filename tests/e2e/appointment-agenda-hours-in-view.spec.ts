// flow: APPOINTMENT-F01, APPOINTMENT-F04
// «By professional · Day» with more professionals than fit across: the hours stay on the left up to the last one and the
// professionals' names on top down to the last hour, on a phone, a tablet and a desktop; from there, a free slot and a
// dragged appointment still give the hour and the professional they are at. Its own salon, on a Monday ahead.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { aMonday, bookACut, cleanSalonAndCards, dragWithMouse, openForACut } from './appointment-helpers';
import { capture } from './captures';
import { shown } from './page-on-view';
import { psql } from './psql';
import { ownerPage, post } from './service-helpers';

const TAG = 'E2E Hours';
const DAY = aMonday(6);
/** Each size books at an hour of its own and drags to the next: no two of its appointments ever overlap. */
const SIZES = [
  { label: '390x844', width: 390, height: 844, from: '10:00', to: '11:00' },
  { label: '820x1180', width: 820, height: 1180, from: '12:00', to: '13:00' },
  { label: '1280x800', width: 1280, height: 800, from: '14:00', to: '15:00' },
] as const;
/** With Ana, more columns than any of the sizes holds. */
const OTHERS = ['Bea', 'Carla', 'Diana', 'Elsa', 'Fani', 'Gema', 'Zoe'];

interface Member {
  id: string;
  full_name: string;
}

let salon!: { service: { id: string }; member: Member };
const team: Member[] = [];

async function hire(context: BrowserContext, name: string): Promise<Member> {
  const member = await post<Member>(context, '/staff/members', { first_name: `${TAG} ${name}`, last_name: 'López' });
  await post(context, '/service/assignments/assign', { service_id: salon.service.id, member_id: member.id }, 200);
  return member;
}

test.beforeAll(async ({ browser }) => {
  cleanSalonAndCards(TAG);
  const { context } = await ownerPage(browser, '/appointment/agenda');
  try {
    salon = await openForACut(context, TAG, DAY);
    for (const name of OTHERS) team.push(await hire(context, name));
  } finally {
    await context.close();
  }
});

test.afterAll(() => cleanSalonAndCards(TAG));

const part = (page: Page, name: string): Locator => shown(page).locator(`[data-testid=appointment-grid-${name}]`);

/** Scrolls the grid as far as it goes to the right and down (`share` of it): where it ended. */
const scrollGrid = (page: Page, across: number, down: number) =>
  part(page, 'scroller').evaluate(
    (element, share) => {
      element.scrollLeft = (element.scrollWidth - element.clientWidth) * share.across;
      element.scrollTop = (element.scrollHeight - element.clientHeight) * share.down;
      return { left: element.scrollLeft, top: element.scrollTop };
    },
    { across, down },
  );

/** How far the hours are from the grid's left edge, and the names from its top edge. */
async function offEdges(page: Page): Promise<{ hours: number; names: number }> {
  const [grid, hour, head] = await Promise.all(
    [part(page, 'scroller'), part(page, 'hour').first(), part(page, 'head').first()].map(async (box) => (await box.boundingBox())!),
  );
  return { hours: Math.round(hour.x - grid.x), names: Math.round(head.y - grid.y) };
}

for (const { label, width, height, from, to } of SIZES) {
  test(`the hours stay on the left and the names on top to the end of the agenda, at ${label}`, async ({ browser }) => {
    const { context, page } = await ownerPage(browser, '/appointment/agenda', { width, height });
    try {
      const last = team.at(-1)!;
      const { id } = await bookACut(context, { tag: TAG, day: DAY, service: salon.service, member: last, customer: `Sara ${label}`, time: from });
      await page.goto(`/appointment/agenda?date=${DAY}`);
      await shown(page).locator('[data-testid=appointment-toolbar-view-staff]').click();
      const booked = shown(page).locator(`[data-testid=appointment-grid-appointment][data-id="${id}"]`);
      await expect(booked).toBeAttached();

      await scrollGrid(page, 0, 0);
      const start = await offEdges(page);
      for (const share of [0.5, 1]) {
        const at = await scrollGrid(page, share, share);
        expect(at.left, 'the professionals do not fit across').toBeGreaterThan(100);
        expect(at.top, 'the hours do not fit down').toBeGreaterThan(100);
        expect(await offEdges(page), `scrolled ${share * 100} %`).toEqual(start);
      }

      await booked.evaluate((element) => element.scrollIntoView({ block: 'center', inline: 'end' }));
      expect(await offEdges(page), 'at the last professional').toEqual(start);
      await capture(page, `APPOINTMENT-F01-hours-in-view-${label}`, { animations: 'disabled' });

      // An hour down, in the last column: the hour it lands on is the one written beside it.
      const hour = (await part(page, 'hour').first().boundingBox())!.height;
      await dragWithMouse(page, booked, { y: hour });
      await expect
        .poll(() => psql(`select to_char(start at time zone 'Europe/Madrid', 'HH24:MI') || ' ' || staff_id from appointment_appointment where id = '${id}'`))
        .toBe(`${to} ${last.id}`);

      const slot = shown(page).locator(`[data-testid=appointment-grid-slot][data-lane="${last.id}"][data-time="16:30"]`);
      await slot.click();
      await page.locator('[data-testid=appointment-slot-menu-book]').click();
      const form = page.locator('ion-modal[data-testid=appointment-form]');
      await expect(form.locator('[data-testid=appointment-form-chosen-span]')).toContainText('4:30 PM');
      await expect(form.locator('[data-testid=appointment-form-chosen-where]')).toContainText(last.full_name);
    } finally {
      await context.close();
    }
  });
}
