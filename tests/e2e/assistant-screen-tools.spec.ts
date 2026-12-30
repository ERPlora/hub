// The assistant's two tools of the screen, with no model, called as the assistant calls them. A reservation is booked
// on «New reservation» (the spec presses «Reserve», as the person) and found in the database; an answer is written in a
// Chat conversation and left unsent.
import { expect, test } from '@playwright/test';

import { aMonday, openForACut, salonCleanUp } from './appointment-helpers';
import { chatSpec, composerBox, conversationWindow, sendButton, teamAt, visitorWrites } from './chat-helpers';
import { psql } from './psql';
import { openTheBookAroundTheFile, SOON, TAG } from './reservation-book-helpers';
import { everyButton, everyField, type Filled, named, timedUse, use, withScreenTools } from './screen-tools-page';
import { ownerPage } from './service-helpers';

test.describe.configure({ mode: 'serial' });

openTheBookAroundTheFile();
chatSpec();

const SALON = 'E2E ScreenFill';
const salonCleanUpNow = (): void => void psql(salonCleanUp(SALON).join('; '));
test.afterAll(salonCleanUpNow);

test('on «New reservation», the tools open the window and fill it; the person presses «Reserve» and it is booked', async ({ browser }) => {
  test.setTimeout(180_000);
  const guest = `${TAG} Screen Marta`;
  const { context, page } = await ownerPage(browser, '/');
  try {
    await withScreenTools(page);
    const list = await use(page, 'screen_read', { route: '/reservation/reservations' });
    const form = await use(page, 'screen_read', { press: named(everyButton(list), /^new reservation$/i).n });
    expect([form.window, form.title]).toEqual([true, 'New reservation']);
    const fields = everyField(form);
    const filled = await use<Filled>(page, 'screen_fill', {
      fields: [
        { field: named(fields, /^name$/i).n, value: guest },
        { field: named(fields, /^phone$/i).n, value: '600111222' },
        { field: named(fields, /^date$/i).n, value: SOON.date },
        { field: named(fields, /^time$/i).n, value: SOON.time },
        { field: named(fields, /^party$/i).n, value: 4 },
      ],
    });
    expect(filled.fields.map(({ label, status }) => [label, status])).toEqual([
      ['Name', 'set'],
      ['Phone', 'set'],
      ['Date', 'set'],
      ['Time', 'set'],
      ['Party', 'set'],
    ]);
    await use(page, 'screen_read');
    await page.locator('[data-testid=reservation-form-submit]').click();
    await expect(page.locator('[data-testid=reservation-form]')).toBeHidden();
    const booked = psql(`select guest_name || '|' || date || '|' || to_char(time, 'HH24:MI') || '|' || party_size from reservation_reservation where guest_name = '${guest}' and not is_deleted`);
    console.log(`reservation_reservation: ${booked}`);
    expect(booked).toBe(`${guest}|${SOON.date}|${SOON.time}|4`);
  } finally {
    await context.close();
  }
});

test('in a Chat conversation, the tools write the answer in its box and leave it unsent', async ({ browser }) => {
  test.setTimeout(180_000);
  const email = `screen.${Date.now()}@cliente.example`;
  const reply = 'Hola: esta noche abrimos a las nueve.';
  await visitorWrites(browser, email, '¿A qué hora abrís esta noche?');
  const { page } = await teamAt(browser, '/');
  await withScreenTools(page);
  const list = await use(page, 'screen_read', { route: '/chat/conversations' });
  const row = list.rows?.find(({ text }) => text.includes(email));
  if (!row) throw new Error(`no row of ${email} in ${JSON.stringify(list.rows)}`);
  const talk = await use(page, 'screen_read', { press: row.n });
  expect(talk.text).toContain('¿A qué hora abrís esta noche?');
  const box = named(everyField(talk), /^escribe un mensaje/i);
  const filled = await use<Filled>(page, 'screen_fill', { fields: [{ field: box.n, value: reply }] });
  expect(filled.fields).toEqual([{ field: box.n, label: box.label, status: 'set', value: reply }]);
  const window = conversationWindow(page);
  await expect(composerBox(window)).toHaveValue(reply);
  await expect(sendButton(window)).toBeEnabled();
  expect(psql(`select count(*) from chat_message where text = '${reply}'`)).toBe('0');
});

test('on «New appointment», the tools fill two lists to search, the day and the time quickly, and no box asks for a keyboard', async ({ browser }) => {
  test.setTimeout(180_000);
  salonCleanUpNow();
  const day = aMonday();
  const { context, page } = await ownerPage(browser, '/');
  try {
    const { service, member } = await openForACut(context, SALON, day);
    await withScreenTools(page);
    await use(page, 'screen_read', { route: '/appointment/agenda' });
    await use(page, 'screen_read', { route: '/reservation/reservations' });
    // Going back to a page already open, the page that leaves stays on top until it has slid away.
    const agenda = await timedUse(page, 'screen_read', { route: '/appointment/agenda' });
    expect(agenda.answer.title).toBe('Appointments · Agenda');
    const form = await use(page, 'screen_read', { press: named(everyButton(agenda.answer), /^(add|new) appointment$/i).n });
    expect([form.window, form.title]).toEqual([true, 'New appointment']);
    const fields = everyField(form);
    const four = await timedUse<Filled>(page, 'screen_fill', {
      fields: [
        { field: named(fields, /^service$/i).n, value: service.name },
        { field: named(fields, /^professional$/i).n, value: member.full_name },
        { field: named(fields, /^day$/i).n, value: day },
        { field: named(fields, /^time$/i).n, value: '10:00' },
      ],
    });
    expect(four.answer.fields.map(({ status }) => status)).toEqual(['set', 'set', 'set', 'set']);
    expect(four.answer.fields.slice(2).map(({ value }) => value)).toEqual([day, '10:00']);
    await expect(page.locator(`[data-testid=appointment-form-service-${service.id}]`)).toBeVisible();
    await expect(page.locator('[data-testid=appointment-form-staff] input')).toHaveValue(member.full_name);
    const one = await timedUse<Filled>(page, 'screen_fill', { fields: [{ field: named(fields, /^time$/i).n, value: '11:30' }] });
    expect(one.answer.fields).toEqual([expect.objectContaining({ label: 'Time', status: 'set', value: '11:30' })]);
    const again = await timedUse(page, 'screen_read');
    const notes = named(everyButton(again.answer), /^notes for the customer/i);
    const unfolded = await timedUse(page, 'screen_read', { press: notes.n });
    console.log(`ms: read going back to a route ${agenda.ms} · fill of 4 ${four.ms} · fill of 1 ${one.ms} · read ${again.ms} · read after unfolding ${unfolded.ms}`);
    expect([...four.keyboard, ...one.keyboard]).toEqual([]);
    expect(notes.label).toBe('Notes for the customer Optional');
    // Waits that end with what they wait for: fixed ones took 2.7 s, 0.8 s and 2.9 s here.
    expect([four.ms < 2500, one.ms < 600, unfolded.ms < 1000]).toEqual([true, true, true]);
  } finally {
    await context.close();
  }
});
