// What the specs that start hub `a` from a template share (base-apps-born-off.spec.ts and
// base-invoicing-template.spec.ts): the three sizes they run at, `a` put back to how a business is born and to every app
// on after each test, the template's load by a click and its undo, and each step's capture.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { appRowsCopy, bounceTasks } from './app-rows-helpers';
import { capture } from './captures';
import { api } from './hub-api';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { untilStill } from './still';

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
  return {
    // Its rows go, and Tasks on and off again through Apps makes the Hub forget what it keeps of the apps off for a
    // minute (its first change writes every app down, off).
    bornOff: async (context) => {
      psql("delete from base_appactivation where host = 'a'");
      await bounceTasks(context, 'enable', 'disable');
    },
    // A change through Apps forgets what the Hub keeps of its apps off for a minute.
    everyAppOn: async (context) => {
      appRows.putBack();
      await bounceTasks(context, 'disable', 'enable');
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
