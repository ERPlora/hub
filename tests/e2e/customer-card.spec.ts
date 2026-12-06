// The customer card in Chrome: a note added in one tab shows in the activity of another tab
// without reloading (CUSTOMER-F05, live); a group and a tag created in their lists are ticked on the
// card and their «Customers» count follows (F06, F27, F28); «Merge with…» folds a duplicate into the
// open card (F13); «Erase personal data» asks first and erases (F16); «Delete» on a row asks first
// and deletes (F07); in Spanish, every search box of Customers is read by its hint (customer-searchbar).
import { type BrowserContext, expect, test } from '@playwright/test';

import { capture, shot } from './captures';
import { api } from './hub-api';
import { login, saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cardOf, cleanUp, createCard, customersReady, e2eName, FLOW_VIEWPORTS, inputOf, rowNamed, searchList, spanishMobile } from './customer-helpers';
import { rowAction } from './service-helpers';
import { toastSaying } from './toast-helpers';

test.afterAll(() => cleanUp());

test('a note added in one tab shows live in the other tab\'s activity', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Notes'), phone: spanishMobile() });
  const other = await context.newPage();
  await other.goto(`${A}/customer/customers/${card.id}`);
  await expect(shown(other).locator('[data-testid=customer-activity-empty]')).toBeVisible();

  await page.goto(`/customer/customers/${card.id}`);
  const form = shown(page).locator('[data-testid=customer-note-form]');
  await expect(form.locator('[data-testid=customer-note-add]')).toHaveJSProperty('disabled', true);
  await form.locator('[data-testid=customer-note-text] textarea').fill('Prefers mornings, allergic to latex');
  await form.locator('[data-testid=customer-note-add]').click();
  await expect(toastSaying(page, /Note added|Nota añadida/)).toBeVisible();
  await expect(form.locator('[data-testid=customer-note-text] textarea')).toHaveValue('');

  // The other tab: same text, no reload.
  const item = shown(other).locator('[data-testid=customer-activity-item]').first();
  await expect(item).toContainText('Prefers mornings, allergic to latex');
  await expect(item).toContainText(/Note added|Nota añadida/);
  await other.screenshot({ path: shot('customer-card-note-live-other-tab') });
  await other.close();
});

// flow: CUSTOMER-F03 — each entry of the activity says who did it: a person by their name and the platform in its own
// words, never its mark («system», «flow_run:…»; hub#1445). The purchase is written here as Sales' notice records it,
// because the e2e stack's worker does not relay that notice.
test('the activity names the person who wrote a note and says the platform recorded a purchase', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Done by'), phone: spanishMobile() });
  psql(
    `insert into customer_activity (id, customer_id, kind, title, text, data, related_id, related_type, actor, created_at) values ` +
      `(gen_random_uuid(), '${card.id}', 'purchase_recorded', '', '', jsonb_build_object('amount', 1250, 'currency', 'EUR'), '', 'sale', 'system', now() - interval '1 minute')`,
  );

  await page.goto(`/customer/customers/${card.id}`);
  const form = shown(page).locator('[data-testid=customer-note-form]');
  await form.locator('[data-testid=customer-note-text] textarea').fill('Prefers mornings');
  await form.locator('[data-testid=customer-note-add]').click();

  const items = shown(page).locator('[data-testid=customer-activity-item]');
  await expect(items).toHaveCount(2);
  await expect(items.nth(0).locator('.customer-activity__when')).toHaveText(/ · (by|por) \S.*$/);
  await expect(items.nth(1).locator('.customer-activity__when')).toHaveText(/ · (Done by the platform|Lo hizo la plataforma)$/);
  await expect(shown(page).locator('[data-testid=customer-activity]')).not.toContainText('system');

  // In Spanish, at the fleet's three sizes.
  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await page.reload();
  await expect(items.nth(1).locator('.customer-activity__when')).toHaveText(/ · Lo hizo la plataforma$/);
  for (const [width, height] of [[1440, 900], [820, 1180], [375, 667]]) {
    await page.setViewportSize({ width, height });
    await shown(page).locator('[data-testid=customer-activity]').scrollIntoViewIfNeeded();
    await capture(page, `customer-card-activity-done-by-the-platform-${width}x${height}`);
  }
});

// flow: CUSTOMER-F32 — the health steps of the activity read in the page language, never by their key (hub#2049).
test('the activity names the health steps: permission given, data updated, permission withdrawn', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Health steps'), phone: spanishMobile() });
  const steps: [string, Record<string, unknown>][] = [
    ['/customer/health/grant', { notice_text: 'I give my permission to keep my allergies.' }],
    ['/customer/health/update', { allergies: 'PPD (hair dye)' }],
    ['/customer/health/withdraw', {}],
  ];
  for (const [path, body] of steps) {
    const res = await api(context, A, 'POST', path, { customer_id: card.id, ...body });
    expect(res.status, path).toBeLessThan(300);
  }

  await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
  await saveSessionForTheSweep(context);
  await page.goto(`/customer/customers/${card.id}`);
  await expect(shown(page).locator('[data-testid=customer-activity-item] .customer-activity__title')).toHaveText([
    'Permiso para guardar datos de salud retirado: datos de salud borrados',
    'Datos de salud actualizados',
    'Permiso para guardar datos de salud dado',
  ]);
  for (const [width, height] of [[1440, 900], [820, 1180], [375, 667]]) {
    await page.setViewportSize({ width, height });
    await shown(page).locator('[data-testid=customer-activity]').scrollIntoViewIfNeeded();
    await capture(page, `customer-card-activity-health-steps-${width}x${height}`);
  }
});

// flow: CUSTOMER-F06 — saving the groups refreshes the card live; that refresh must not untick the tag
// ticked right after and not saved yet («Save tags» sent none and the card lost it).
test('a group and a tag made in their lists are assigned on the card; their counts follow', async ({ page, context }) => {
  await login(page, A, '/customer/groups');
  const card = await createCard(context, { name: e2eName('Member') });
  const groupName = e2eName('VIP');
  const tagName = e2eName('Loyal');

  // Groups → «Add» → «New group».
  await shown(page).locator('[data-testid=customer-groups-add]').click();
  const groupForm = page.locator('ion-modal[data-testid=customer-group-form]');
  await inputOf(groupForm, 'customer-group-form-name').fill(groupName);
  await groupForm.locator('[data-testid=customer-group-form-submit]').click();
  await expect(groupForm).toBeHidden();
  await searchList(page, 'customer-groups', groupName);
  await expect(rowNamed(page, 'customer-groups', groupName)).toBeVisible();

  // Tags → «Add» → «New tag» (through the footer tab).
  await shown(page).locator('[data-testid=tab-tags]').click();
  await page.waitForURL(/\/customer\/tags$/);
  await shown(page).locator('[data-testid=customer-tags-add]').click();
  const tagForm = page.locator('ion-modal[data-testid=customer-tag-form]');
  await inputOf(tagForm, 'customer-tag-form-name').fill(tagName);
  await tagForm.locator('[data-testid=customer-tag-form-submit]').click();
  await expect(tagForm).toBeHidden();

  // On the card: tick them and save.
  await page.goto(`/customer/customers/${card.id}`);
  const groups = shown(page).locator('[data-testid=customer-groups]');
  await groups.locator('[data-testid=customer-groups-item-' + (await idOf(context, 'groups', groupName)) + ']').click();
  await groups.locator('[data-testid=customer-groups-save]').click();
  await expect(toastSaying(page, /Groups assigned|Grupos asignados/)).toBeVisible();
  const tags = shown(page).locator('[data-testid=customer-tags]');
  await tags.locator('[data-testid=customer-tags-item-' + (await idOf(context, 'tags', tagName)) + ']').click();
  await tags.locator('[data-testid=customer-tags-save]').click();
  await expect(toastSaying(page, /Tags assigned|Etiquetas asignadas/)).toBeVisible();
  await expect.poll(async () => (await cardOf(context, card.id)).data.group_ids.length).toBe(1);
  await expect.poll(async () => (await cardOf(context, card.id)).data.tag_ids.length).toBe(1);
  await page.screenshot({ path: shot('customer-card-groups-tags') });

  // The lists count the card.
  await page.goto('/customer/groups');
  await searchList(page, 'customer-groups', groupName);
  await expect(rowNamed(page, 'customer-groups', groupName)).toContainText('1');
});

// flow: CUSTOMER-F06 — the other way round: a tag saved first, then a group ticked; the card changes
// meanwhile (someone renames it) and its live result arrives before «Save groups»: the tick stays, the
// card keeps both, and both stay ticked at every size.
test('a tag saved first, a group ticked while the card changes, then saved: the card keeps both', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Both') });
  const tag = await api<{ id: string }>(context, A, 'POST', '/customer/tags', { name: e2eName('Regular') });
  const group = await api<{ id: string }>(context, A, 'POST', '/customer/groups', { name: e2eName('Gold') });
  expect([tag.status, group.status]).toEqual([201, 201]);

  await page.goto(`/customer/customers/${card.id}`);
  const tags = shown(page).locator('[data-testid=customer-tags]');
  const groups = shown(page).locator('[data-testid=customer-groups]');
  await tags.locator(`[data-testid=customer-tags-item-${tag.data.id}]`).click();
  await tags.locator('[data-testid=customer-tags-save]').click();
  await expect(toastSaying(page, /Tags assigned|Etiquetas asignadas/)).toBeVisible();
  const groupBox = groups.locator(`[data-testid=customer-groups-item-${group.data.id}]`);
  await groupBox.click();
  await expect(groupBox).toHaveJSProperty('checked', true);
  const renamed = e2eName('Both renamed');
  expect((await api(context, A, 'POST', '/customer/customers/update', { id: card.id, name: renamed })).status).toBe(200);
  await expect(shown(page).locator('ion-title')).toContainText(renamed);
  await expect(groupBox).toHaveJSProperty('checked', true);
  await groups.locator('[data-testid=customer-groups-save]').click();
  await expect(toastSaying(page, /Groups assigned|Grupos asignados/)).toBeVisible();
  await expect
    .poll(async () => {
      const { data } = await cardOf(context, card.id);
      return [data.group_ids, data.tag_ids];
    })
    .toEqual([[group.data.id], [tag.data.id]]);

  for (const vp of FLOW_VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto(`/customer/customers/${card.id}`);
    const box = (kind: 'groups' | 'tags', id: string) => shown(page).locator(`[data-testid=customer-${kind}-item-${id}]`);
    await expect(box('groups', group.data.id)).toHaveJSProperty('checked', true);
    await expect(box('tags', tag.data.id)).toHaveJSProperty('checked', true);
    await box('tags', tag.data.id).scrollIntoViewIfNeeded();
    await page.screenshot({ path: shot(`FIX-CUSTOMER-CARD-GROUP-LOST-AFTER-TAG-${vp.label}`) });
  }
  // The owner's session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
  if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
});

/** The id of an `e2e.` group or tag by its name (setup evidence, through the API). */
async function idOf(context: BrowserContext, kind: 'groups' | 'tags', name: string): Promise<string> {
  const res = await api<{ rows: { id: string; name: string }[] }>(context, A, 'GET', `/customer/${kind}?search=${encodeURIComponent(name)}`);
  const found = res.data.rows.find((r) => r.name === name);
  if (!found) throw new Error(`no ${kind} ${name}`);
  return found.id;
}

test('«Merge with…» folds a duplicate into the open card', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const stays = await createCard(context, { name: e2eName('Laura Pérez'), email: 'laura.e2e@example.com' });
  const duplicate = await createCard(context, { name: e2eName('Laura P.'), phone: spanishMobile() });

  await page.goto(`/customer/customers/${stays.id}`);
  await shown(page).locator('[data-testid=customer-detail-merge]').click();
  const panel = shown(page).locator('[data-testid=customer-merge]');
  await expect(panel).toContainText(/Merge a duplicate customer|Fusionar una ficha duplicada/);
  await panel.locator('[data-testid=customer-picker-search] input').fill(duplicate.name);
  await panel.locator(`[data-testid=customer-picker-result-${duplicate.id}]`).click();
  await expect(panel.locator('[data-testid=customer-merge-confirm]')).toContainText(duplicate.name);
  await page.screenshot({ path: shot('customer-card-merge-confirm') });
  await panel.locator('[data-testid=customer-merge-submit]').click();
  await expect(toastSaying(page, duplicate.name)).toBeVisible();

  // The survivor gained the phone and the activity says so; the duplicate is gone.
  await expect(shown(page).locator('[data-fact=phone] dd')).not.toHaveText('—');
  await expect(shown(page).locator('[data-testid=customer-activity-item][data-kind=merged]')).toBeVisible();
  expect((await cardOf(context, duplicate.id)).status).toBe(404);
  await page.goto('/customer/customers');
  await customersReady(page);
  await searchList(page, 'customer-list', duplicate.name);
  await expect(shown(page).locator('[data-testid=customer-list-empty]')).toBeVisible();
});

test('«Erase personal data» asks first, then erases and goes back to the list', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Erase me'), phone: spanishMobile(), email: 'erase.e2e@example.com' });
  await page.goto(`/customer/customers/${card.id}`);
  await shown(page).locator('[data-testid=customer-detail-erase]').click();
  const panel = shown(page).locator('[data-testid=customer-erase]');
  await expect(panel).toContainText(/cannot be undone|no se puede deshacer/);
  await inputOf(panel, 'customer-erase-reason').fill('Asked by email (e2e)');
  await page.screenshot({ path: shot('customer-card-erase-confirm') });
  // Nothing is erased until the danger button.
  expect((await cardOf(context, card.id)).status).toBe(200);
  await panel.locator('[data-testid=customer-erase-submit]').click();
  await page.waitForURL(/\/customer\/customers$/);
  await expect(toastSaying(page, /Personal data erased|Datos personales borrados/)).toBeVisible();
  expect((await cardOf(context, card.id)).status).toBe(404);
});

test('«Delete» on a row asks in a dialog, then deletes', async ({ page, context }) => {
  await login(page, A, '/customer/customers');
  const card = await createCard(context, { name: e2eName('Delete me') });
  await page.goto('/customer/customers');
  await customersReady(page);
  await searchList(page, 'customer-list', card.name);
  await rowAction(page, 'customer-list', card.id, 'delete');
  const dialog = page.locator('ion-modal[data-testid=customer-delete-confirm]');
  await expect(dialog).toContainText(card.name);
  await page.screenshot({ path: shot('customer-list-delete-confirm') });
  await dialog.locator('[data-testid=customer-delete-confirm-submit]').click();
  await expect(dialog).toBeHidden();
  await expect(shown(page).locator('[data-testid=customer-list-empty]')).toBeVisible();
  expect((await cardOf(context, card.id)).status).toBe(404);
});

// flow: customer-searchbar — Ionic 8 names the field of an `ion-searchbar` «search text», in English, whatever its hint
// says, so a screen reader read «search text» on the card's tag search (past 100 tags), in «Merge with…» and in the
// till's customer search. More than 100 tags make the card offer its search: they are made once per run of the file,
// and `cleanUp` takes them away.
let manyTags: Promise<void> | undefined;
function ensureManyTags(context: BrowserContext): Promise<void> {
  manyTags ??= (async () => {
    for (let i = 0; i <= 100; i++) {
      const made = await api(context, A, 'POST', '/customer/tags', { name: e2eName(`Tag ${String(i).padStart(3, '0')}`) });
      expect(made.status).toBe(201);
    }
  })();
  return manyTags;
}

for (const viewport of FLOW_VIEWPORTS) {
  test(`customer-searchbar at ${viewport.label}: in Spanish the search boxes of Customers are named by their hint, never «search text»`, async ({ page, context }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await login(page, A, '/customer/customers');
    await context.addCookies([{ name: 'django_language', value: 'es', domain: new URL(A).hostname, path: '/' }]);
    await ensureManyTags(context);
    const card = await createCard(context, { name: e2eName('Searchbars') });
    await page.goto(`${A}/customer/customers/${card.id}`);
    await expect(page.locator('html')).toHaveAttribute('lang', /^es/);

    // The card's «Etiquetas», past 100 tags: its search.
    const tags = shown(page).locator('[data-testid=customer-tags]');
    await expect(tags.locator('[data-testid=customer-tags-search] input')).toHaveAttribute('aria-label', 'Buscar etiqueta…');
    await expect(tags.getByRole('searchbox', { name: 'Buscar etiqueta…', exact: true })).toBeVisible();

    // «Fusionar con…»: the customer picker, with the hint the panel gives it.
    await shown(page).locator('[data-testid=customer-detail-merge]').click();
    const panel = shown(page).locator('[data-testid=customer-merge]');
    await expect(panel.locator('[data-testid=customer-picker-search] input')).toHaveAttribute('aria-label', 'Buscar la ficha duplicada');
    await expect(panel.getByRole('searchbox', { name: 'Buscar la ficha duplicada', exact: true })).toBeVisible();
    await panel.locator('[data-testid^=customer-picker-result-], [data-testid=customer-picker-empty]').first().waitFor({ state: 'visible' });
    await panel.locator('[data-testid=customer-picker-search]').scrollIntoViewIfNeeded();
    await page.screenshot({ path: shot(`FIX-HUB-CUSTOMER-SEARCHBARS-NAMED-IN-ENGLISH-${viewport.label}`) });

    // The till's customer search (its preview page): the picker with its own hint.
    await page.goto(`${A}/customer/preview/customer-search`);
    await shown(page).locator('[data-testid=customer-search-trigger]').click();
    const modal = page.locator('ion-modal[data-testid=customer-search-modal]');
    await expect(modal.getByRole('searchbox', { name: 'Buscar por nombre, teléfono, email…', exact: true })).toBeVisible();
  });
}
