// The connection for AI assistants (MCP) of Settings › General, in the three viewports: it comes off and shows no
// address; on, its address to copy and how to connect in the API's documentation; off again, both go.
// flow: BASE-F146
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown } from './page-on-view';
import { collectProblems } from './problems';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';

const VIEWPORTS = [
  { width: 375, height: 812 },
  { width: 820, height: 1180 },
  { width: 1440, height: 900 },
];

const switchedOff = () => psql('delete from base_apisettings');

test.beforeEach(switchedOff);
test.afterAll(switchedOff);

const testid = (page: Page, id: string) => shown(page).locator(`[data-testid="${id}"]`);

async function snap(page: Page, name: string): Promise<void> {
  expect(await horizontalOverflow(page), `${name}: no sideways scroll`).toBeLessThanOrEqual(0);
  await capture(page, name);
}

/** The card in the middle of the screen: the ones above it load after it and push it down. */
async function snapCard(page: Page, name: string): Promise<void> {
  const card = testid(page, 'api-docs-card');
  await untilStill(page);
  await card.evaluate((node) => node.scrollIntoView({ block: 'center' }));
  await expect(testid(page, 'mcp-toggle')).toBeInViewport({ ratio: 1 });
  await snap(page, name);
}

for (const viewport of VIEWPORTS) {
  const { width } = viewport;
  test(`the connection for AI assistants, off, on and off again at ${width}`, async ({ browser }) => {
    const { context, page } = await signedInSpanish(browser, viewport, '/settings');
    const problems = await collectProblems(page);
    await expect(testid(page, 'api-docs-toggle')).toBeVisible();
    await expect(testid(page, 'mcp-toggle')).toContainText('Conexión para asistentes de IA (MCP)');
    await expect(testid(page, 'mcp-address-url')).toHaveCount(0);
    await snapCard(page, `BASE-F146-off-${width}`);

    await testid(page, 'mcp-toggle').click();
    await expect(testid(page, 'mcp-address-url')).toHaveText(`${A}/api/mcp`);
    await testid(page, 'api-docs-toggle').click();
    await expect(testid(page, 'api-docs-open')).toBeVisible();
    await snapCard(page, `BASE-F146-on-${width}`);

    await testid(page, 'api-docs-open').click();
    await expect(testid(page, 'api-docs-mcp')).toContainText(`${A}/api/mcp`);
    await snap(page, `BASE-F146-docs-${width}`);

    await page.goBack();
    await testid(page, 'mcp-toggle').click();
    await expect(testid(page, 'mcp-address-url')).toHaveCount(0);
    const seen = await problems();
    expect([...seen.console, ...seen.page]).toEqual([]);
    await context.close();
  });
}
