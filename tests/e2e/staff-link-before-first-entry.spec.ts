// flow: STAFF-F03 STAFF-F08
// The owner makes the team's records ready before their first day: whoever accepted the invitation on erplora.com and has
// never opened the Hub is in «Usuario del Hub», the record hangs from their account, and the first time they come in
// they find it in «Mi ficha». A business of its own: nobody of the hubs `a` or `b` is left without having come in.
import { expect, type Page, test } from '@playwright/test';

import { turnOn } from './app-commands';
import { capture } from './captures';
import { api } from './hub-api';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { businessOnSaas, chooseOwnLanguage, joinsAsEmployee, type SaasOwner, signUpOnSaas } from './saas-owner';
import { pickMember } from './staff-helpers';
import { STACK } from './stack';

const FIELD = 'staff-member-form-user_id';

let owner: SaasOwner;
let invited: SaasOwner;
let origin: string;

test.beforeAll(async ({ browser }) => {
  owner = await signUpOnSaas(browser, 'link-owner');
  invited = await signUpOnSaas(browser, 'link-invited');
  const business = await businessOnSaas(owner, { name: `Link ${Date.now().toString(36)}`, country: 'ES' });
  await joinsAsEmployee(owner, invited, business);
  origin = STACK.hub(business.slug);
  await login(owner.page, origin, '/', owner.credentials);
  await chooseOwnLanguage(owner.context, origin, 'es');
  await turnOn(owner.context, origin, 'staff');
});

test.afterAll(async () => {
  await owner?.context.close();
  await invited?.context.close();
});

/** The account's name in the Hub: nobody was asked for one, so what goes before the «@». */
const nameOf = (person: SaasOwner) => person.credentials.email.split('@')[0];

async function accountsOffered(page: Page, name: string): Promise<void> {
  const input = page.locator(`[data-testid=${FIELD}] input`);
  for (const { width, height } of FLEET_SIZES) {
    await page.setViewportSize({ width, height });
    await input.click();
    const option = page.locator(`[data-testid^=${FIELD}-option-]`, { hasText: name });
    await expect(option).toBeVisible();
    await option.scrollIntoViewIfNeeded();
    await capture(page, `hub-4072-accounts-${width}x${height}`);
    await input.press('Escape');
    await expect(option).toHaveCount(0);
  }
}

test('the record of someone who has not come in yet is linked to their account, and is theirs the first time they do', async () => {
  const page = owner.page;
  await page.goto(`${origin}/employees`);
  await expect(shown(page).getByText('Aún no ha entrado')).toBeVisible();

  await page.goto(`${origin}/staff/members`);
  await shown(page).getByTestId('staff-members-add').click();
  const form = page.locator('ion-modal[data-testid=staff-member-form]');
  await form.locator('[data-testid=staff-member-form-first_name] input').fill('Eva');
  await form.locator('[data-testid=staff-member-form-last_name] input').fill('Martín');
  await accountsOffered(page, nameOf(invited));
  await pickMember(page, FIELD, nameOf(invited), nameOf(invited));
  await form.getByTestId('staff-member-form-submit').click();
  await expect(form).toBeHidden();

  // Opened again, the account it hangs from goes by the record's name: an account without a name of its own takes it.
  await shown(page).getByText('Eva Martín').first().click();
  await expect(page.locator(`[data-testid=${FIELD}] input`)).toHaveValue('Eva Martín');
  for (const { width, height } of FLEET_SIZES) {
    await page.setViewportSize({ width, height });
    await page.locator(`[data-testid=${FIELD}]`).scrollIntoViewIfNeeded();
    await capture(page, `hub-4072-linked-${width}x${height}`);
  }

  await login(invited.page, origin, '/', invited.credentials);
  const mine = await api<{ full_name: string } | null>(invited.context, origin, 'GET', '/staff/members/mine');
  expect(mine.status, JSON.stringify(mine.data)).toBe(200);
  expect(JSON.stringify(mine.data)).toContain('Eva');
});
