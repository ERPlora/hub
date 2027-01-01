// flow: AGENT-F01, AGENT-F02, AGENT-F03, AGENT-F04, AGENT-F07 — from the side menu, the owner opens «Agent», which works in
// Automations from the start, takes it off and puts it back, and sees its replies of the month and what it never does, and makes it
// think more; an app that is off cannot be
// switched. On a plan without the agent, the screen says what it does and offers the plans. Seen at three sizes in
// Spanish, with nothing past the right edge.
import { expect, test } from '@playwright/test';

import { agentAtRest, agentInThePlan, REPLIES } from './agent-at-work';
import { saasSql } from './assistant-real';
import { turnOffTurnedOn, turnOn, turnOnMissing } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { shown, testid } from './page-on-view';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { keepPhotoOfA, type PhotoOfA } from './saas-photo';
import { capturedAtEachSize } from './screen';
import { A } from './stack';
import { unfoldPinnedMenu } from './topbar';

const DESK = { width: 1440, height: 900 };
const turnedOn: string[] = [];
let photo: PhotoOfA;

interface Assignments {
  rows: { app: string; active: boolean; assigned: boolean }[];
}

test.beforeAll(async ({ browser }) => {
  photo = keepPhotoOfA('e2e_agent_screen_photo');
  const { context } = await localOwner(browser, DESK);
  await turnOnMissing(context, A, ['agent', 'flow'], turnedOn);
  await context.close();
});

test.afterAll(async ({ browser }) => {
  psql('delete from agent_assignment; delete from agent_settings');
  agentAtRest();
  const { context } = await localOwner(browser, DESK);
  await turnOffTurnedOn(context, A, turnedOn);
  await context.close();
  photo.putBack();
});

test('AGENT-F01 to F04: the owner decides where the agent works, and sees its replies and what it never does', async ({ browser }) => {
  await photo.send({ plan: { slug: 'starter' } });
  agentInThePlan();
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  const assigned = async () =>
    (await api<Assignments>(context, A, 'GET', '/agent/assignments')).data.rows.find((row) => row.app === 'flow')?.assigned;

  await unfoldPinnedMenu(page);
  await page.getByTestId('nav-agent').click();
  await expect(page).toHaveURL(`${A}/agent`);
  await expect(testid(page, 'agent-app-flow')).toBeVisible();
  await expect(testid(page, 'agent-quota')).toContainText(`0 / ${REPLIES}`);
  await expect(testid(page, 'agent-never').locator('h3')).toHaveCount(5);
  await capture(page, 'agent-from-the-menu');

  const works = shown(page).getByRole('switch', { name: 'El agente trabaja en Automatizaciones' });
  await expect(works).toBeChecked();
  await works.click();
  await expect.poll(assigned).toBe(false);
  await expect(works).not.toBeChecked();
  await capturedAtEachSize(page, 'agent-screen', 'agent-assignments');

  await works.focus();
  await page.keyboard.press('Space');
  await expect.poll(assigned).toBe(true);
  await expect(works).toBeChecked();
  await context.close();
});

test('AGENT-F07: the owner makes it think more, and the last reply is not enough for it', async ({ browser }) => {
  await photo.send({ plan: { slug: 'starter' } });
  agentInThePlan();
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  const level = async () => (await api<{ level: string }>(context, A, 'GET', '/agent/settings')).data.level;
  // erplora.com counts the replies: this stack's gives only one.
  saasSql("update hubs_plan set agent_replies_per_month = 1 where slug = 'free'");
  await page.goto(`${A}/agent`);
  await expect(testid(page, 'agent-level')).toContainText('En Profundo piensa más cada respuesta, y cada una cuenta como dos.');
  await expect(testid(page, 'agent-quota')).toContainText('0 / 1');
  await expect(testid(page, 'agent-quota')).not.toContainText('Solo queda una normal');

  await testid(page, 'agent-level-deep').click();
  await expect.poll(level).toBe('deep');
  await expect(testid(page, 'agent-level-deep')).toHaveAttribute('aria-pressed', 'true');
  await expect(testid(page, 'agent-quota')).toContainText('Solo queda una normal');
  await capturedAtEachSize(page, 'agent-level', 'agent-level');

  await testid(page, 'agent-level-normal').click();
  await expect.poll(level).toBe('normal');
  await expect(testid(page, 'agent-quota')).not.toContainText('Solo queda una normal');
  await context.close();
});

test('AGENT-F01: an app that is off says so, and its switch cannot be touched', async ({ browser }) => {
  await photo.send({ plan: { slug: 'starter', agent_replies_per_month: 1500 } });
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  // Chosen by the owner, so it does not go off with Automations, which it came along with.
  await turnOn(context, A, 'agent');
  expect((await api(context, A, 'POST', '/apps/disable', { app: 'flow' })).status).toBe(200);
  try {
    await page.goto(`${A}/agent`);
    await expect(testid(page, 'agent-app-off-flow')).toHaveText('App sin activar');
    await expect(shown(page).getByRole('switch', { name: 'El agente trabaja en Automatizaciones' })).toBeDisabled();
    await capturedAtEachSize(page, 'agent-app-off', 'agent-assignments');
  } finally {
    await turnOn(context, A, 'flow');
    await context.close();
  }
});

test('AGENT-F03: on a plan without the agent, the screen says what it does and offers the plans', async ({ browser }) => {
  await photo.send({ plan: { slug: 'free', agent_replies_per_month: 0 } });
  const { context, page } = await localOwner(browser, DESK, { language: 'es' });
  await page.goto(`${A}/agent`);
  await expect(testid(page, 'agent-missing')).toContainText('Tu plan no incluye el agente');
  await expect(testid(page, 'agent-see-plans')).toHaveText('Ver planes');
  await expect(testid(page, 'agent-assignments')).toHaveCount(0);
  await capturedAtEachSize(page, 'agent-no-plan', 'agent-missing');
  await context.close();
});
