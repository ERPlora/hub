// What the pickers of a screen or a window hold once a person has chosen in them, for screens-text-fits.spec.ts: a picker
// opens empty, and only with an option chosen does it show its name, beside the button that clears it.
import type { Locator, Page } from '@playwright/test';

/** How long the options of a picker may take to come. */
const OPTIONS_MS = 10_000;

/** The list of options on view: Ionic hides a list it has closed, and leaves it on the page. */
const LIST = 'ion-popover.combo__popover:not(.overlay-hidden)';

/** Opens `picker` and takes its longest option. False, with its list closed again, if it offers none. */
async function longestChosen(page: Page, picker: Locator): Promise<boolean> {
  await picker.click({ timeout: OPTIONS_MS });
  const list = page.locator(LIST);
  await list.locator('[role=option], .combo__status:not(:has(ion-spinner))').first().waitFor({ timeout: OPTIONS_MS });
  const names = await list.locator('[role=option]').allInnerTexts();
  if (names.length) {
    const longest = names.reduce((best, name, at) => (name.length > names[best].length ? at : best), 0);
    await list.locator('[role=option]').nth(longest).click({ timeout: OPTIONS_MS });
  } else {
    await picker.press('Escape');
  }
  await list.waitFor({ state: 'hidden', timeout: OPTIONS_MS });
  return names.length > 0;
}

/** The pickers on view inside `scope`. */
export const pickersIn = (scope: Locator): Locator => scope.locator('ion-input input[role=combobox]:visible');

/** Chooses in each empty picker inside `scope`, from the first to the last, as one may offer what suits those before it
 *  (the professionals who do the services chosen). Answers how many took an option. */
export async function chooseInPickers(page: Page, scope: Locator): Promise<number> {
  const pickers = pickersIn(scope);
  let chosen = 0;
  for (let index = 0; index < (await pickers.count()); index++) {
    const picker = pickers.nth(index);
    if ((await picker.isDisabled()) || (await picker.inputValue())) continue;
    if (await longestChosen(page, picker)) chosen += 1;
  }
  return chosen;
}
