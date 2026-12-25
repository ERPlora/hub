// TASK-F11 and TASK-F14 from the sheet: a task or a project deleted there closes the sheet, and the sheet paints no notice
// at all (neither that it no longer exists nor that it could not be loaded), also when the live notice that it is gone
// arrives before the answer to the deletion.
import { expect, test } from '@playwright/test';

import { FLEET_SIZES } from './page-on-view';
import { holdAnswer, saidMeanwhile } from './removal-race';
import { untilStill } from './still';
import { cleanUp, named, post, rowOf, signedIn } from './task-helpers';

test.beforeAll(cleanUp);
test.afterAll(cleanUp);

for (const size of FLEET_SIZES) {
  test(`At ${size.width}, TASK-F11: a task deleted from its sheet closes it without any notice`, async ({ browser }) => {
    // flow: TASK-F11
    const { context, page } = await signedIn(browser, '/task/tasks', undefined, size);
    const title = named(`Delete ${size.width}`);
    await post(context, '/task/tasks', { title });
    await page.goto('/task/tasks');
    await rowOf(page, 'task-tasks', title).locator('th').click();
    const sheet = page.locator('ion-modal[data-testid=task-sheet]');
    await expect(sheet.locator('[data-testid=task-sheet-title]')).toContainText(title);
    await holdAnswer(page, '**/api/task/tasks/delete');
    const said = await saidMeanwhile(page, { selector: 'ion-modal[data-testid=task-sheet] .inline-feedback' });
    await sheet.locator('[data-testid=task-sheet-delete]').click();
    await page.locator('[data-testid=task-sheet-delete-confirm-submit]').click();
    await expect(sheet).toBeHidden();
    await expect(rowOf(page, 'task-tasks', title)).toHaveCount(0);
    await untilStill(page);
    expect(await said()).toBe(false);
    await context.close();
  });

  test(`At ${size.width}, TASK-F14: a project deleted from its sheet closes it without any notice`, async ({ browser }) => {
    // flow: TASK-F14
    const { context, page } = await signedIn(browser, '/task/projects', undefined, size);
    const name = named(`Delete ${size.width}`);
    await post(context, '/task/projects', { code: `e2e-${Date.now().toString(36)}`, name });
    await page.goto('/task/projects');
    await rowOf(page, 'task-projects', name).locator('th').click();
    const sheet = page.locator('ion-modal[data-testid=task-project-sheet]');
    await expect(sheet.locator('[data-testid=task-project-sheet-title]')).toContainText(name);
    await holdAnswer(page, '**/api/task/projects/delete');
    const said = await saidMeanwhile(page, { selector: 'ion-modal[data-testid=task-project-sheet] .inline-feedback' });
    await sheet.locator('[data-testid=task-project-sheet-delete]').click();
    await page.locator('[data-testid=task-project-sheet-delete-confirm-submit]').click();
    await expect(sheet).toBeHidden();
    await expect(rowOf(page, 'task-projects', name)).toHaveCount(0);
    await untilStill(page);
    expect(await said()).toBe(false);
    await context.close();
  });
}
