// «Tus automatizaciones» opened in Spanish with a few automations of this run, found by the search box.
import type { Browser, BrowserContext, Page } from '@playwright/test';

import { manualFlow } from './flow-helpers';
import { signedInSpanish } from './login';
import { shown } from './page-on-view';

export interface ListedAutomations {
  context: BrowserContext;
  page: Page;
  /** What every automation of the run is named after: `<name> <suffix>`. */
  name: string;
}

/** One manual automation per suffix, made in that order (the last one is the last touched), and the list searched for
 *  them. The caller closes `context`. */
export async function automationsListed(
  browser: Browser,
  viewport: { label: string; width: number; height: number },
  { tag, suffixes }: { tag: string; suffixes: string[] },
): Promise<ListedAutomations> {
  const name = `${tag} ${viewport.label} ${Date.now().toString(36)}`;
  const { context, page } = await signedInSpanish(browser, viewport, '/flow/automations');
  try {
    for (const suffix of suffixes) await manualFlow(context, `${name} ${suffix}`, [{ id: 's1', kind: 'ask', title: `${name}?` }], []);
    await shown(page).locator('[data-testid=flow-list-search] input').fill(name);
  } catch (failure) {
    await context.close();
    throw failure;
  }
  return { context, page, name };
}
