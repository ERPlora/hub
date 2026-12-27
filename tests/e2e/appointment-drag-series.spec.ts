// flow: APPOINTMENT-F04, APPOINTMENT-F14 — a date of a series dropped on the agenda asks what the panel asks: «This
// appointment only» or «This and all following appointments». Closing the question leaves it where it was; either answer
// leaves it where it was dropped, also on an earlier day of its week; a day that is taken is refused and it goes back.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { aMonday, bookACut, bookWeeklyCuts, cleanSalonAndCards, dragWithMouse, openForACut, openTheDay, REVIEW_SIZES } from './appointment-helpers';
import { shown } from './page-on-view';
import { psql } from './psql';
import { stamp } from './sale-helpers';
import { capturedAtSizes, ownerPage, post } from './service-helpers';
import { expectInSight, toastWithId } from './toast-helpers';

const TAG = `e2e Apt Drag ${stamp()}`;
const plus = (day: string, days: number): string => new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
const WEDNESDAYS = [0, 1, 2].map((week) => plus(aMonday(week), 2));
const TUESDAYS = WEDNESDAYS.map((day) => plus(day, -1));

interface Diary {
  ana: string;
  bea: string;
  /** The appointments of the series, in order. */
  dates: string[];
}

/** Ana's cut every Wednesday at 10:00, three times, and Bea, who also does it; `taken`: a Tuesday at 10:00 already hers. */
async function diary(context: BrowserContext, taken?: string): Promise<Diary> {
  const { service, member } = await openForACut(context, TAG, WEDNESDAYS[0]!);
  for (const day of [...WEDNESDAYS.slice(1), ...TUESDAYS]) await openTheDay(context, TAG, day);
  const bea = await post<{ id: string }>(context, '/staff/members', { first_name: `${TAG} Bea`, last_name: 'Ruiz' });
  await post(context, '/service/assignments/assign', { service_id: service.id, member_id: bea.id }, 200);
  const series = await bookWeeklyCuts(context, { tag: TAG, day: WEDNESDAYS[0]!, service, member, customer: 'Paula', count: 3 });
  if (taken) await bookACut(context, { tag: TAG, day: taken, service, member });
  const dates = psql(`select id from appointment_appointment where recurring_id = '${series}' order by start`).split('\n');
  return { ana: member.id, bea: bea.id, dates };
}

/** What Paula has booked: day, time, minutes and who, in order. */
function booked(): string[] {
  return psql(
    `select to_char(a.start at time zone 'Europe/Madrid', 'YYYY-MM-DD HH24:MI') || ' ' || a.duration_minutes || ' ' || split_part(a.staff_name, ' ', 5)
     from appointment_appointment a join customer_customer c on c.id = a.customer_id
     where c.name = '${TAG} Paula' and a.status = 'confirmed' and a.deleted_at is null order by a.start`,
  ).split('\n');
}

const AS_BOOKED = WEDNESDAYS.map((day) => `${day} 10:00 30 Ana`);
const question = (page: Page): Locator => page.locator('ion-modal[data-testid=appointment-move-scope]');

async function answer(page: Page, which: 'this' | 'following'): Promise<void> {
  await page.locator(`[data-testid=appointment-move-scope-${which}]`).click();
  await expect(question(page)).toBeHidden();
}

async function agenda(page: Page, span: 'day' | 'week', date: string): Promise<Locator> {
  await page.goto(`/appointment/agenda?view=staff&span=${span}&date=${date}`);
  return shown(page);
}

async function hourOf(view: Locator): Promise<number> {
  return (await view.locator('[data-testid=appointment-grid-hour]').first().boundingBox())!.height;
}

test.beforeEach(() => cleanSalonAndCards(TAG));
test.afterAll(() => cleanSalonAndCards(TAG));

test('on the day: closing the question changes nothing, «only» moves it alone, and its new length goes to all that follow', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    const { dates } = await diary(context);
    const view = await agenda(page, 'day', WEDNESDAYS[1]!);
    const block = view.locator(`[data-testid=appointment-grid-appointment][data-id="${dates[1]}"]`);
    await expect(block).toHaveAttribute('title', /^10:00\s?AM/);
    const hour = await hourOf(view);

    await dragWithMouse(page, block, { y: hour });
    await expect(question(page)).toContainText('This appointment is part of a repeating series.');
    await capturedAtSizes(page, 'APPOINTMENT-F04-drag-asks', REVIEW_SIZES, async () => {
      await expect(page.locator('[data-testid=appointment-move-scope-following]')).toBeInViewport();
    });
    await page.keyboard.press('Escape');
    await expect(question(page)).toBeHidden();
    await expect(block).toHaveAttribute('title', /^10:00\s?AM/);
    expect(booked()).toEqual(AS_BOOKED);

    await dragWithMouse(page, block.locator('[data-testid=appointment-grid-resize]'), { y: hour / 2 });
    await answer(page, 'following');
    await expect(toastWithId(page, 'appointment-series-outcome')).toContainText('2 appointments moved');
    expect(booked()).toEqual([AS_BOOKED[0], ...WEDNESDAYS.slice(1).map((day) => `${day} 10:00 60 Ana`)]);

    await dragWithMouse(page, block, { y: hour });
    await answer(page, 'this');
    await expect(toastWithId(page, 'appointment-agenda-outcome')).toContainText('Appointment moved.');
    expect(booked()).toEqual([AS_BOOKED[0], `${WEDNESDAYS[1]} 11:00 60 Ana`, `${WEDNESDAYS[2]} 10:00 60 Ana`]);
  } finally {
    await context.close();
  }
});

test('on the day: to another professional, with all that follow', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    const { ana, bea, dates } = await diary(context);
    const view = await agenda(page, 'day', WEDNESDAYS[1]!);
    const block = view.locator(`[data-testid=appointment-grid-appointment][data-id="${dates[1]}"]`);
    await expect(block).toBeVisible();
    const column = async (id: string): Promise<number> => (await view.locator(`[data-testid=appointment-grid-lane][data-lane="${id}"]`).boundingBox())!.x;
    await dragWithMouse(page, block, { x: (await column(bea)) - (await column(ana)) });
    await answer(page, 'following');
    await expect(toastWithId(page, 'appointment-series-outcome')).toContainText('2 appointments now with');
    expect(booked()).toEqual([AS_BOOKED[0], ...WEDNESDAYS.slice(1).map((day) => `${day} 10:00 30 Bea`)]);
  } finally {
    await context.close();
  }
});

/** Drags the second date to the Tuesday of its week, on the week board, and answers «following». */
async function toTuesday(page: Page, { ana, dates }: Diary): Promise<{ chip: Locator; tuesday: Locator }> {
  const view = await agenda(page, 'week', WEDNESDAYS[1]!);
  const cell = (day: string): Locator => view.locator(`[data-testid=appointment-week-cell][data-lane="${ana}"][data-day="${day}"]`);
  const chip = cell(WEDNESDAYS[1]!).locator(`[data-testid=appointment-week-chip][data-id="${dates[1]}"]`);
  await expect(chip).toBeVisible();
  const [from, to] = [(await cell(WEDNESDAYS[1]!).boundingBox())!, (await cell(TUESDAYS[1]!).boundingBox())!];
  await dragWithMouse(page, chip, { x: to.x - from.x });
  await answer(page, 'following');
  return { chip, tuesday: cell(TUESDAYS[1]!) };
}

test('on the week: to an earlier day, it goes there that same week and the series follows it', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    const salon = await diary(context);
    const { tuesday } = await toTuesday(page, salon);
    await expect(tuesday.locator(`[data-testid=appointment-week-chip][data-id="${salon.dates[1]}"]`)).toBeVisible();
    await expect(toastWithId(page, 'appointment-series-outcome')).toContainText('1 appointment moved');
    expect(booked()).toEqual([AS_BOOKED[0], ...TUESDAYS.slice(1).map((day) => `${day} 10:00 30 Ana`)]);
  } finally {
    await context.close();
  }
});

test('on the week: a day that is taken is refused, said on the page, and it goes back', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    const { chip } = await toTuesday(page, await diary(context, TUESDAYS[1]));
    const notice = shown(page).locator('[data-testid=appointment-agenda-notice]');
    await expect(notice).toContainText(/overlap|already/i);
    await expect(chip).toBeVisible();
    expect(booked()).toEqual(AS_BOOKED);
    await capturedAtSizes(page, 'APPOINTMENT-F14-day-taken', REVIEW_SIZES, async () => {
      await expect(notice).toBeVisible();
    });
  } finally {
    await context.close();
  }
});

test('on the week: a later week that is taken on the new day is said with its day and why, and stays until closed', async ({ browser }) => {
  test.setTimeout(120_000);
  const { context, page } = await ownerPage(browser, '/appointment/agenda');
  try {
    await toTuesday(page, await diary(context, TUESDAYS[2]));
    const outcome = toastWithId(page, 'appointment-series-outcome');
    await expect(outcome).toContainText(/1 could not be booked: Tuesday, .+ \d{4}: \w+/);
    expect(booked()).toEqual([AS_BOOKED[0], `${TUESDAYS[1]} 10:00 30 Ana`]);
    await capturedAtSizes(page, 'APPOINTMENT-F14-not-booked', REVIEW_SIZES, async () => {
      await expectInSight(outcome);
    });
  } finally {
    await context.close();
  }
});
