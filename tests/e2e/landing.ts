// Where a spec's login lands on its way back from the SaaS (`login` of login.ts): on `next`, or on the Access page
// holding back an entry that would sign another device out because the plan covers no more at a time (BASE-F57). The
// person a spec signs in means to get in, so a held entry is entered anyway; the spec about that question drives it
// itself (fix-hub-entry-asks-before-signing-out-the-printing-tablet.spec.ts). Before the trip, a session kept from an
// earlier spec may have ended since: the Access page says so, and the login enters again from there.
import { expect, type Locator, type Page } from '@playwright/test';

/** Whether two addresses are the same once written the same way (`http://a.localhost:8000` and `…:8000/`). */
export const sameAddress = (one: string, other: string): boolean => new URL(one).href === new URL(other).href;

/** Whether `url` is the Access page holding an entry back (`/login?entry=held`). */
export const heldEntry = (url: URL): boolean => url.pathname === '/login' && url.searchParams.get('entry') === 'held';

/** Whether `url` is the Access page saying why this browser's session ended (`/login?notice=…`), such as another
 *  device's entry signing it out because the plan covers no more at a time. */
const endedHere = (url: URL): boolean => url.pathname === '/login' && url.searchParams.has('notice');

/** A session kept from an earlier spec that has ended since lands on the Access page: the person enters again with
 *  the account («Enter with your account»), and the trip goes through the SaaS. */
export async function enterAgainIfEnded(page: Page): Promise<void> {
  if (endedHere(new URL(page.url()))) await page.getByTestId('access-account').click();
}

/** «Enter here» of the question an entry held back asks: the hub is up, asking before it lets the person in. */
export const HELD_QUESTION = '[data-testid=entry-hold-submit]';
const heldQuestion = (page: Page): Locator => page.locator(HELD_QUESTION);

/** What a login back from the SaaS waits for: `target`, or the Access page holding its entry back. */
export const landedOrHeld =
  (target: string) =>
  (url: URL): boolean =>
    sameAddress(url.href, target) || heldEntry(url);

/** Whether the page is still on the held entry's question and «Enter here» can be pressed (not while it reads). */
async function askedNow(page: Page): Promise<boolean> {
  return heldEntry(new URL(page.url())) && (await heldQuestion(page).isEnabled({ timeout: 100 }).catch(() => false));
}

/** On to `target` with the session the jump opened: a held entry entered anyway («Enter here», with a full load), and
 *  a jump that cut `page.goto` short (`jumped`), which lands on its own `next`, sent on. The page may leave the question
 *  by itself, with nothing pressed: when nobody is left out any more by the time it reads it, it enters on its own,
 *  and another tab of the same browser that enters (the SaaS's launcher opening the business it made) brings this one
 *  in too. */
export async function onToNext(page: Page, target: string, jumped: boolean): Promise<void> {
  const held = (): boolean => heldEntry(new URL(page.url()));
  if (held()) {
    await expect.poll(async () => !held() || (await askedNow(page))).toBe(true);
    if (await askedNow(page)) {
      await heldQuestion(page)
        .click({ timeout: 15_000 })
        .catch((error: unknown) => {
          if (held()) throw error;
        });
    }
    await page.waitForURL((url) => !heldEntry(url));
  }
  if (jumped && !sameAddress(page.url(), target)) await page.goto(target);
}
