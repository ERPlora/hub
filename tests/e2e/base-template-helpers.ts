// What the specs that start hub `a` from a template share (base-apps-born-off.spec.ts, base-invoicing-template.spec.ts
// and base-home-template-from-data.spec.ts): the three sizes they run at, `a` put back to how a business is born (also
// in Spain) and to every app on after each test, the template's load by a click and its undo, and each step's capture.
import { type Browser, type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { emptyOfTemplateData, type Registration, registerBusinessIn, registrationOf } from './business';
import { capture } from './captures';
import { api } from './hub-api';
import { signedInSpanish } from './login';
import { horizontalOverflow, shown, testid } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';
import { appRowsCopy, bounceTasks } from './app-rows-helpers';

export const VIEWPORTS = {
  390: { width: 390, height: 844 },
  834: { width: 834, height: 1112 },
  1440: { width: 1440, height: 900 },
} as const;

/** What a template's load answers. */
export interface TemplateLoadAnswer {
  id: string;
  status: string;
  report: { apps: { id: string }[] };
}

/** `a`'s apps around a spec whose tests run one after another. */
export interface HubAApps {
  /** `a` as a business is born: every app off. */
  bornOff: (context: BrowserContext) => Promise<void>;
  /** `a` back to every app on, as the spec found it. */
  everyAppOn: (context: BrowserContext) => Promise<void>;
  /** `body` on `a`'s Home, signed in in Spanish, as a business of Spain is born (nothing a template brings, every app
   *  off but Taxes), where the templates card is; then the load is undone and `a` gets back every app on and its
   *  country. */
  homeBornInSpain: (browser: Browser, viewport: Viewport, body: (home: SpanishHome) => Promise<void>) => Promise<void>;
}

/** A size of the browser's window. */
export interface Viewport {
  width: number;
  height: number;
}

/** `a`'s Home of `homeBornInSpain`: the page, its context, the template's load and the templates card. */
export interface SpanishHome {
  context: BrowserContext;
  page: Page;
  load: TemplateLoad;
  card: Locator;
}

/** `a`'s apps around a spec: its tests run one after another, and its rows of the apps (every app on, as
 *  `seed_local_hubs` wrote them) are kept in the table `copy` before the first test and dropped after the last. */
export function hubAApps(copy: string): HubAApps {
  const appRows = appRowsCopy(copy);
  test.describe.configure({ mode: 'serial' });
  test.beforeAll(() => {
    const kept = Number(psql("select count(*) from base_appactivation where host = 'a' and state = 'on'"));
    if (!kept) throw new Error("`a` has no app on: run `manage.py seed_local_hubs` on this run's database first.");
    appRows.keep();
  });
  // Its rows go, and Tasks on and off again through Apps makes the Hub forget what it keeps of the apps off for a
  // minute (its first change writes every app down, off).
  const bornOff = async (context: BrowserContext): Promise<void> => {
    psql("delete from base_appactivation where host = 'a'");
    await bounceTasks(context, 'enable', 'disable');
  };
  // A change through Apps forgets what the Hub keeps of its apps off for a minute.
  const everyAppOn = async (context: BrowserContext): Promise<void> => {
    appRows.putBack();
    await bounceTasks(context, 'disable', 'enable');
  };
  const bornInSpain = async (context: BrowserContext, registration: Registration): Promise<void> => {
    await registerBusinessIn(registration, 'ES');
    await emptyOfTemplateData(context, A);
    await bornOff(context);
    // A business of Spain is born with Taxes on.
    const taxes = await api(context, A, 'POST', '/apps/enable', { app: 'tax' });
    expect(taxes.status, JSON.stringify(taxes.data)).toBe(200);
  };
  return {
    bornOff,
    everyAppOn,
    homeBornInSpain: async (browser, viewport, body) => {
      const registration = registrationOf('a');
      const { context, page } = await signedInSpanish(browser, viewport, '/');
      const load = templateLoad(context);
      try {
        await bornInSpain(context, registration);
        await page.goto(`${A}/`);
        const card = testid(page, 'blueprint-card');
        await expect(card).toContainText('Empieza con un negocio como el tuyo');
        await body({ context, page, load, card });
      } finally {
        await load.undo();
        await everyAppOn(context);
        await registerBusinessIn(registration, registration.country);
        await context.close();
      }
    },
  };
}

/** A template's load in `a`, started by a click and undone in the test's `finally` (template-data.test.ts). */
export interface TemplateLoad {
  /** Clicks `button`, which loads a template, and checks the load went in whole. */
  startedBy: (button: Locator) => Promise<TemplateLoadAnswer>;
  /** Takes out of `a` what the load brought, if it went in. */
  undo: () => Promise<void>;
}

export function templateLoad(context: BrowserContext): TemplateLoad {
  let id = '';
  return {
    startedBy: async (button) => {
      const imported = button.page().waitForResponse(
        (response) => response.url().endsWith('/api/settings/data/blueprints/import') && response.request().method() === 'POST',
      );
      await button.click();
      const answer = await imported;
      const load = (await answer.json()) as TemplateLoadAnswer;
      // Kept before the check, so a load that went in only in part is undone too.
      id = load.id;
      expect([answer.status(), load.status], JSON.stringify(load.report)).toEqual([200, 'complete']);
      return load;
    },
    undo: async () => {
      if (!id) return;
      const undone = await api(context, A, 'POST', '/settings/data/imports/undo', { id });
      expect(undone.status, 'the load is undone').toBe(200);
    },
  };
}

/** The capture of each step of a spec, `<prefix>-<step>-<width>`, once the screen settled and nothing scrolls
 *  sideways. */
export function snapsAs(prefix: string): (page: Page, step: string, width: number) => Promise<void> {
  return async (page, step, width) => {
    await expect(shown(page).locator('ion-skeleton-text:visible')).toHaveCount(0);
    await untilStill(page);
    expect(await horizontalOverflow(page), `${step} at ${width}: no sideways scroll`).toBeLessThanOrEqual(0);
    await capture(page, `${prefix}-${step}-${width}`);
  };
}
