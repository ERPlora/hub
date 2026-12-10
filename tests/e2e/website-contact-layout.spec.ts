// flow: WEBSITE-F10 — the public page's contact section with only some of its blocks (the hours alone, a phone alone,
// WhatsApp and the socials alone, each beside the hours, and everything): what it shows sits balanced in the section,
// what is left blank on one side is left blank on the other, never a half of the page empty beside a lone block, at
// 375, 820 and 1440, in the four templates for the hours alone and in classic for the rest. Hub `a`'s site is put
// back as found and offline after, also when a test fails: the other specs expect `/` of `a` to jump to the login.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { A } from './stack';
import { atRest, baseline, ownerOfTheSite, PHONE, PUBLIC_SIZES, type Site, siteBackOffline, visitor, WIDE } from './website-helpers';

const KEY = 'WEBSITE-CONTACT-LAYOUT';
const TEMPLATES = ['classic', 'modern', 'bold', 'minimal'] as const;
/** Bootstrap rounds a column's width to the pixel on each side. */
const SLACK = 2;

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map((day) => ({
  day,
  intervals: day === 'sun' ? [] : [{ opens: '09:00', closes: '20:00' }],
}));
const NO_SOCIALS = { instagram: '', facebook: '', tiktok: '', x: '' };
const INSTAGRAM = { ...NO_SOCIALS, instagram: 'https://instagram.com/e2e.bakery' };
const NOTHING = { hidden: false, title: '', phone: '', whatsapp: '', email: '', socials: NO_SOCIALS, hours: [] };

/** The partial contacts an owner leaves, by name. */
const CONTACTS: Record<string, Record<string, unknown>> = {
  'hours-only': { hours: WEEK },
  'phone-only': { phone: PHONE },
  'whatsapp-and-socials-only': { whatsapp: PHONE, socials: INSTAGRAM },
  'phone-and-hours': { phone: PHONE, hours: WEEK },
  'whatsapp-and-hours': { whatsapp: PHONE, hours: WEEK },
  everything: { phone: PHONE, email: 'hello@e2e-bakery.es', whatsapp: PHONE, socials: INSTAGRAM, hours: WEEK },
};

test.describe.configure({ mode: 'serial' });

let owner: { context: BrowserContext; page: Page } | undefined;
let found: Site | undefined;

test.beforeAll(async ({ browser }) => {
  ({ owner, found } = await ownerOfTheSite(browser, WIDE));
});

test.afterAll(async () => {
  try {
    if (owner && found) await siteBackOffline(owner.context, found);
  } finally {
    await owner?.context.close();
  }
});

/** `a`'s site in `template` with only its contact on the page, filled with `contact`, saved and published. */
async function publishContact(template: string, contact: Record<string, unknown>): Promise<void> {
  if (!owner) throw new Error('No owner of a.');
  const site = baseline(template) as { content: Record<string, Record<string, unknown>> };
  const content: Record<string, Record<string, unknown>> = { ...site.content, contact: { ...NOTHING, ...contact } };
  for (const section of ['gallery', 'reviews', 'location']) content[section] = { ...content[section], hidden: true };
  const saved = await api(owner.context, A, 'POST', '/website/site', { ...site, content });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  const published = await api(owner.context, A, 'POST', '/website/site/publish');
  expect(published.status, JSON.stringify(published.data)).toBe(200);
}

/** How much of the contact's grid is left blank on its left and on its right: from each edge of the grid to the
 *  nearest thing it shows (a phone or email chip, the WhatsApp and socials pills, the hours card). The grid is left in
 *  the middle of the screen for its capture. */
async function blankSides(page: Page): Promise<{ left: number; right: number; blocks: number }> {
  const grid = page.locator('[data-ep-section="contact"] .row.g-4').first();
  return grid.evaluate((root) => {
    root.scrollIntoView({ block: 'center', behavior: 'instant' });
    const boxes = [...root.querySelectorAll('.ws-chip, .btn.rounded-pill, .card')].map((block) => block.getBoundingClientRect());
    const frame = root.getBoundingClientRect();
    return {
      left: Math.min(...boxes.map((box) => box.left)) - frame.left,
      right: frame.right - Math.max(...boxes.map((box) => box.right)),
      blocks: boxes.length,
    };
  });
}

/** A visitor's look at the published page at each of the three sizes: the contact balanced, and its capture. */
async function balancedAtEachSize(browser: Browser, name: string): Promise<void> {
  for (const size of PUBLIC_SIZES) {
    const { context, page } = await visitor(browser, { width: size.width, height: size.height });
    try {
      await page.goto(`${A}/`);
      await expect(page.locator('[data-ep-section="contact"]')).toBeVisible();
      const sides = await blankSides(page);
      expect(sides.blocks, `${name} at ${size.name}: nothing painted`).toBeGreaterThan(0);
      const lopsided = Math.abs(sides.left - sides.right);
      expect(lopsided, `${name} at ${size.name}: ${JSON.stringify(sides)}`).toBeLessThanOrEqual(SLACK);
      await atRest(page);
      await capture(page, `${KEY}-${name}-${size.name}`);
    } finally {
      await context.close();
    }
  }
}

for (const template of TEMPLATES) {
  test(`${KEY}: with only the opening hours, ${template} puts them in the section without a half of it left blank`, async ({
    browser,
  }) => {
    await publishContact(template, CONTACTS['hours-only']);
    await balancedAtEachSize(browser, `hours-only-${template}`);
  });
}

for (const [name, contact] of Object.entries(CONTACTS).filter(([name]) => name !== 'hours-only')) {
  test(`${KEY}: the contact with ${name.replaceAll('-', ' ')} sits balanced in the section`, async ({ browser }) => {
    await publishContact('classic', contact);
    await balancedAtEachSize(browser, `${name}-classic`);
  });
}
