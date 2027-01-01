// Picking a day or a time in the date and time fields of @erplora/ui (DateField, TimeField, and the two of a
// DateTimeField) as a person does: a tap on the field opens Ionic's calendar or time wheel in the middle of the screen;
// the person moves to the month and taps the day, or takes the hour, the minute and AM/PM and presses Done; Clear empties
// a field that is not required. The field then shows the value in the app's language.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, type Locator, type Page } from '@playwright/test';

import { HUB_DIR } from './paths';
import { settled } from './still';

/** Opens the picker of `field`: the ion-datetime of the popover it presents (Ionic hides the inline popovers that are
 *  not presented), once ready (before, the calendar does not move to another month). */
export async function openPicker(page: Page, field: Locator, presentation: 'date' | 'time'): Promise<Locator> {
  await field.click();
  const picker = page.locator(`ion-popover.ep-picker-field__popover--${presentation}:not(.overlay-hidden) ion-datetime`);
  await expect(picker).toHaveClass(/datetime-ready/);
  return picker;
}

/** The month the calendar shows, as `year * 12 + month`: the middle one of the three it renders. */
export async function shownMonth(picker: Locator): Promise<number> {
  const day = picker.locator('.calendar-month').nth(1).locator('.calendar-day[data-month]').first();
  const [year, month] = await Promise.all([day.getAttribute('data-year'), day.getAttribute('data-month')]);
  return Number(year) * 12 + Number(month);
}

async function confirm(picker: Locator): Promise<void> {
  await picker.locator('#confirm-button').click();
  await expect(picker).toBeHidden();
}

/** `YYYY-MM-DD` of the local day `days` from today (the business's clock is the machine's in local runs). */
export function localDay(days = 0): string {
  const day = new Date();
  day.setDate(day.getDate() + days);
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}

/** `day` (`YYYY-MM-DD`) as a DateField shows it in `locale`: by default to the specs' owner, who reads the Hub in
 *  American English. */
export function dayAsShown(day: string, locale = 'en-US'): string {
  const options = { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' } as const;
  return new Intl.DateTimeFormat(locale, options).format(Date.parse(`${day}T00:00:00Z`));
}

/** `time` (`HH:MM`, 24 hours) as a TimeField shows it, to the specs' owner in American English («9:30 AM»; «9:30» in
 *  Spanish): the short time a list writes too. */
export function timeAsShown(time: string, locale = 'en-US'): string {
  const options = { timeStyle: 'short', timeZone: 'UTC' } as const;
  return new Intl.DateTimeFormat(locale, options).format(Date.parse(`1970-01-01T${time}:00Z`));
}

/** `time` as the server saves it in a text (a check's title, a notice): CLDR's «2:35 PM» keeps a narrow no-break space
 *  before AM or PM, where the browser's Intl may write a plain one. An equality in SQL needs this one. */
export function timeAsSaved(time: string, locale = 'en-US'): string {
  return timeAsShown(time, locale).replace(/\s(?=[AP]M$)/, ' ');
}

/** What the open `picker` does not show: the days of its month, its wheels and its buttons that are out of the screen, or
 *  cut by the popover that holds them, once it stays where it opened. */
export async function cutInPicker(picker: Locator): Promise<string[]> {
  await settled(picker.page());
  return picker.evaluate((host) => {
    const frame = host.closest('ion-popover')!.shadowRoot!.querySelector('.popover-content')!.getBoundingClientRect();
    const root = host.shadowRoot!;
    const parts = [...root.querySelectorAll('.calendar-month:nth-child(2) .calendar-day[data-day], ion-picker, .datetime-buttons ion-button')];
    const painted = parts.filter((part) => part.getClientRects().length > 0);
    return [host, ...painted].flatMap((part) => {
      const box = part.getBoundingClientRect();
      const top = Math.max(frame.top, 0);
      const bottom = Math.min(frame.bottom, window.innerHeight);
      const left = Math.max(frame.left, 0);
      const right = Math.min(frame.right, window.innerWidth);
      const whole = box.top >= top - 1 && box.bottom <= bottom + 1 && box.left >= left - 1 && box.right <= right + 1;
      return whole ? [] : [part.id || part.getAttribute('data-day') || part.localName];
    });
  });
}

/** `day` (`YYYY-MM-DD`) in the calendar `picker`, moved to its month. */
export async function dayIn(picker: Locator, day: string): Promise<Locator> {
  const [year, month, date] = day.split('-').map(Number);
  const target = year * 12 + month;
  for (let moves = 0; moves < 24; moves++) {
    const shown = await shownMonth(picker);
    if (shown === target) break;
    // Every tap on an arrow moves a month, also one made while the calendar still slides to the last.
    await picker.locator(shown < target ? '[part~="next-button"]' : '[part~="previous-button"]').click();
    await expect.poll(() => shownMonth(picker)).not.toBe(shown);
  }
  return picker.locator('.calendar-month').nth(1).locator(`.calendar-day[data-day="${date}"][data-month="${month}"]`);
}

/** Picks `day` (`YYYY-MM-DD`) in the DateField `field`. */
export async function pickDay(page: Page, field: Locator, day: string): Promise<void> {
  const picker = await openPicker(page, field, 'date');
  await (await dayIn(picker, day)).click();
  await expect(picker).toBeHidden();
}

/** Picks `day` (`YYYY-MM-DD`) in the DateField `field` once its calendar shows it offers no later day. */
export async function pickLastDay(page: Page, field: Locator, day: string): Promise<void> {
  const picker = await openPicker(page, field, 'date');
  await expect.poll(() => picker.evaluate((calendar: HTMLElement & { max?: string }) => calendar.max)).toBe(day);
  await (await dayIn(picker, day)).click();
  await expect(picker).toBeHidden();
}

/** A wheel of Ionic's picker, by what it holds. */
type Wheel = 'year' | 'hour' | 'minute' | 'dayPeriod';

/** The English name Ionic gives each wheel; the shell renames it in the page's language (`ionicLabels`). */
const IONIC_WHEEL_NAMES: Record<Wheel, string> = {
  year: 'Select a year',
  hour: 'Select an hour',
  minute: 'Select a minute',
  dayPeriod: 'Select a day period',
};

const shellNames = (language: 'en' | 'es'): Record<Wheel, string> =>
  JSON.parse(readFileSync(join(HUB_DIR, 'packages', 'ui', 'src', 'shell', 'locales', `${language}.json`), 'utf8')).ionicLabels;

/** A selector of the wheel `column` of a picker, whatever language names it. */
export function wheelNamed(column: Wheel): string {
  const names = new Set([IONIC_WHEEL_NAMES[column], shellNames('en')[column], shellNames('es')[column]]);
  return `:is(${[...names].map((name) => `ion-picker-column[aria-label="${name}"]`).join(', ')})`;
}

/** Taps the option of the wheel `column` that reads `text` until the wheel holds it: in its middle (`option-active`) and
 *  taken as its value (the `active` part). The first alone is not enough: an option let go keeps it a moment longer.
 *  A quarter of a second after a wheel last scrolls it takes the option then in its middle, undoing a tap made
 *  meanwhile: AM or PM redraws the hours and scrolls their wheel, so the hour tapped right after it is lost, and is
 *  tapped again as a person would. */
export async function spin(picker: Locator, column: Wheel, text: string): Promise<void> {
  const wheel = picker.locator(wheelNamed(column));
  const option = wheel.locator('ion-picker-column-option').filter({ hasText: new RegExp(`^${text}$`) });
  const held = wheel.locator('ion-picker-column-option.option-active[part~="active"]');
  await expect(async () => {
    await option.click();
    await expect(held).toHaveText(text, { timeout: 2_000 });
  }).toPass();
}

/** Picks `time` (`HH:MM`, 24 hours) in the TimeField `field`, and fails if the field is left at another: on a wheel with
 *  AM and PM (a page in English) or on the 24-hour wheel of a language that reads the clock that way, whose hours have
 *  two digits. */
export async function pickTime(page: Page, field: Locator, time: string): Promise<void> {
  const picker = await openPicker(page, field, 'time');
  const [hours, minutes] = time.split(':').map(Number);
  const halves = (await picker.locator(wheelNamed('dayPeriod')).count()) > 0;
  if (halves) await spin(picker, 'dayPeriod', hours < 12 ? 'AM' : 'PM');
  await spin(picker, 'hour', halves ? String(hours % 12 || 12) : String(hours).padStart(2, '0'));
  await spin(picker, 'minute', String(minutes).padStart(2, '0'));
  await confirm(picker);
  const locale = halves ? 'en-US' : ((await page.locator('html').getAttribute('lang')) ?? 'en-US');
  await expect(field.locator('input')).toHaveValue(timeAsShown(time, locale));
}

/** Empties the DateField or TimeField `field` (one that is not required) with its picker's Clear. */
export async function clearPick(page: Page, field: Locator, presentation: 'date' | 'time'): Promise<void> {
  const picker = await openPicker(page, field, presentation);
  await picker.locator('#clear-button').click();
  await expect(picker).toBeHidden();
}

/** Picks `value` (`YYYY-MM-DDTHH:MM`) in the DateTimeField `pair` (its group): the day, then the time. */
export async function pickDayTime(page: Page, pair: Locator, value: string): Promise<void> {
  const [day, time] = value.split('T');
  await pickDay(page, pair.locator('ion-input').first(), day);
  await pickTime(page, pair.locator('ion-input').last(), time);
}
