// flow: STAFF-F01, STAFF-F04, TAX-F02, INVENTORY-F06, TASK-F12, FLOW-F27 — hub#4976: a field that asks for a shape (a
// colour, a key, a slug, the name of a header) refused by the server says how it is written, with an example, and that
// reason reads whole in the three sizes; never «Introduce un valor válido.». Nothing is created: every save is refused.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { whileSignedInSpanish } from './login';
import { FLEET_SIZES, shown } from './page-on-view';

const COLOUR = 'Escribe el color como #RRGGBB (por ejemplo #6366f1).';

interface FormWindow {
  page: string;
  add: string;
  form: string;
  /** The text of each field, by the end of its hook; the first one is the field of the shape. */
  typed: Record<string, string>;
  says: string;
}

const WINDOWS: FormWindow[] = [
  { page: '/staff/members', add: 'staff-members-add', form: 'staff-member-form', typed: { color: 'azul', first_name: 'Ana', last_name: 'López' }, says: COLOUR },
  { page: '/staff/roles', add: 'staff-roles-add', form: 'staff-role-form', typed: { color: 'azul', name: 'Estilista' }, says: COLOUR },
  {
    page: '/tax/categories',
    add: 'tax-categories-add',
    form: 'tax-category-form',
    typed: { key: 'comida-llevar', name: 'Comida para llevar' },
    says: 'Usa solo minúsculas sin tilde, números, puntos (.) y guiones bajos (_), empezando por una letra (por ejemplo, comida.llevar).',
  },
  {
    page: '/inventory/categories',
    add: 'inventory-categories-add',
    form: 'inventory-category',
    typed: { slug: 'Vinos y cervezas', name: 'Vinos y cervezas' },
    says: 'Usa solo minúsculas sin tilde y números, con un solo guion (-) entre palabras (por ejemplo, vinos-y-cervezas).',
  },
  { page: '/task/projects', add: 'task-projects-add', form: 'task-project-form', typed: { color: 'azul', code: 'e2e-4976', name: 'Reforma' }, says: COLOUR },
];

/** Every line of `reason` is on view: not cut by its box, by the window nor by the bar of its buttons. */
async function expectReadWhole(reason: Locator): Promise<void> {
  // Brought just inside the edge of the window, it can miss a fraction of a pixel; each line is judged below.
  await expect(reason).toBeInViewport({ ratio: 0.99 });
  await expect
    .poll(() =>
      reason.evaluate((node) => {
        const text = document.createRange();
        text.selectNodeContents(node);
        return [...text.getClientRects()].every((line) =>
          [line.left + 2, line.right - 2].every((x) => {
            const seen = document.elementFromPoint(x, line.top + line.height / 2);
            return seen !== null && (node.contains(seen) || seen.contains(node));
          }),
        );
      }),
    )
    .toBe(true);
}

async function refusedIn(page: Page, window: FormWindow, size: string): Promise<void> {
  await page.goto(window.page);
  await shown(page).locator(`[data-testid=${window.add}]`).click();
  const field = (name: string): Locator => page.locator(`ion-modal [data-testid=${window.form}-${name}]`);
  for (const [name, text] of Object.entries(window.typed)) await field(name).locator('input').fill(text);
  const [shape] = Object.keys(window.typed);
  await page.locator('ion-modal [data-testid$=-form-submit]').click();
  const reason = field(shape).getByText(window.says, { exact: true });
  await expectReadWhole(reason);
  await capture(page, `shape-reason-${window.form}-${size}`);
}

async function refusedInACall(page: Page, size: string): Promise<void> {
  await page.goto('/flow/automations/new');
  const editor = shown(page);
  await editor.locator('[data-testid=flow-editor-name] input').fill('E2E 4976');
  await editor.locator('[data-testid=flow-editor-add-http]').click();
  await editor.locator('[data-testid=flow-http-url-s1-text-0]').fill('https://localhost/e2e');
  await editor.locator('[data-testid=flow-http-addheader-s1]').click();
  await editor.locator('[data-testid=flow-http-header-name-s1-0] input').fill('Mi clave');
  await editor.locator('[data-testid=flow-http-header-value-s1-0-text-0]').fill('1');
  await editor.locator('[data-testid=flow-editor-save]').click();
  const reason = editor.locator('[data-testid=flow-http-headers-error-s1]');
  await expect(reason).toHaveText('Usa solo letras sin tilde, números y guiones (-) en el nombre de la cabecera, hasta 64 caracteres (por ejemplo, X-Api-Key).');
  await expectReadWhole(reason);
  await capture(page, `shape-reason-flow-header-${size}`);
}

/** Each window in a tab of its own: closing it leaves behind what was typed. */
async function inATab(context: BrowserContext, walk: (page: Page) => Promise<void>): Promise<void> {
  const page = await context.newPage();
  await walk(page);
  await page.close();
}

for (const { width, height } of FLEET_SIZES) {
  const label = `${width}x${height}`;
  test(`${label}: a text of another shape says how it is written`, async ({ browser }) => {
    test.slow();
    await whileSignedInSpanish(browser, { width, height }, '/', async (_page, context) => {
      for (const window of WINDOWS) await inATab(context, (page) => refusedIn(page, window, label));
      await inATab(context, (page) => refusedInACall(page, label));
    });
  });
}
