// flow: BASE-F64 (base/WORKBOOK.md)
// «My profile» of an employee the owner gave a role of the business names that role by its name, under their name and in
// «Role in this business», never the one of their invitation: on the open screen as soon as it is given, after a reload,
// and in the three sizes, nothing cut. The role is the run's own, deleted after it, and the employee ends with their
// invitation's.
import { expect, type Page, test } from '@playwright/test';

import { uniqueName } from './business';
import { capture } from './captures';
import { spanishPerson } from './home-helpers';
import { api } from './hub-api';
import { saveSessionForTheSweep } from './login';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { collectProblems } from './problems';
import { psql } from './psql';
import { EMPLOYEE } from './saas-sign-in';
import { A } from './stack';

const SIZES = [
  { width: 375, height: 667 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
] as const;

const employeeId = () => psql(`select username from auth_user where email = '${EMPLOYEE.email}'`);
const summary = (page: Page) => testid(page, 'profile-summary');

async function namesTheRole(page: Page, name: string): Promise<void> {
  await expect(summary(page)).toContainText(name);
  await expect(summary(page)).not.toContainText('Empleado');
  await expect(shown(page).getByText(`Rol en este negocio: ${name}`, { exact: true })).toBeVisible();
}

test('BASE-F64: the employee’s «My profile» names the role of the business they hold, never their invitation’s', async ({ browser }) => {
  const employee = await spanishPerson(browser, SIZES[2], EMPLOYEE);
  await saveSessionForTheSweep(employee.context);
  const owner = await spanishPerson(browser, SIZES[2]);
  const problems = await collectProblems(employee.page);
  const name = uniqueName('Camarero');
  const made = await api<{ key: string }>(owner.context, A, 'POST', '/roles', { based_on: 'hub_employee', name });
  expect(made.status).toBe(200);
  try {
    await employee.page.goto(`${A}/profile`);
    await expect(summary(employee.page)).toContainText('Empleado');
    await expect(shown(employee.page).getByText('Rol en este negocio: Empleado', { exact: true })).toBeVisible();

    const given = await api(owner.context, A, 'POST', '/roles/assign', { person: employeeId(), role: made.data.key });
    expect(given.status).toBe(200);
    await namesTheRole(employee.page, name);

    await employee.page.reload();
    for (const size of SIZES) {
      await employee.page.setViewportSize(size);
      await namesTheRole(employee.page, name);
      await employee.page.mouse.move(0, 0);
      expect(await horizontalOverflow(employee.page), `${size.width}: no sideways scroll`).toBeLessThanOrEqual(0);
      await capture(employee.page, `BASE-F64-profile-own-role-${size.width}`);
    }
    expect((await problems()).console).toEqual([]);
  } finally {
    await api(owner.context, A, 'POST', '/roles/assign', { person: employeeId(), role: 'hub_employee' });
    expect((await api(owner.context, A, 'POST', '/roles/delete', { role: made.data.key })).status).toBe(200);
    await owner.context.close();
    await employee.context.close();
  }
});
