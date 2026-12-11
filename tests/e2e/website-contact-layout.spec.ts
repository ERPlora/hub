// flow: WEBSITE-F10 — the public page's contact section with only some of its blocks (the hours alone, a phone alone,
// WhatsApp and the socials alone, each beside the hours, and everything), at 375, 820 and 1440. Under classic's centred
// headings what it shows sits balanced, what is left blank on one side is left blank on the other, never a half of the
// page empty beside a lone block; under the headings at the start of modern, bold and minimal a lone block starts where
// its heading starts, never floating in the middle. The hours alone in the four templates, WhatsApp and the socials alone
// in classic and bold, the rest in classic. Hub `a`'s site is put back as found and offline after, also when a test
// fails: the other specs expect `/` of `a` to jump to the login.
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { A } from './stack';
import { atRest, baseline, ownerOfTheSite, PHONE, PUBLIC_SIZES, type Site, siteBackOffline, visitor, WIDE } from './website-helpers';

const KEY = 'WEBSITE-CONTACT-LAYOUT';
const TEMPLATES = ['classic', 'modern', 'bold', 'minimal'] as const;
/** The templates that centre their sections' headings; the others start them at the left. */
const CENTRED = new Set(['classic']);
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

/** Where the contact's grid shows something: how much of the grid is left blank on its left and on its right (from each
 *  edge to the nearest phone or email chip, WhatsApp or socials pill, or hours card) and how far the first of them
 *  starts from the section's heading. The grid is left in the middle of the screen for its capture. */
interface Layout {
  left: number;
  right: number;
  fromHeading: number;
  blocks: number;
}

async function contactLayout(page: Page): Promise<Layout> {
  return page.locator('[data-ep-section="contact"]').evaluate((section) => {
    const grid = section.querySelector('.row.g-4') as Element;
    grid.scrollIntoView({ block: 'center', behavior: 'instant' });
    const boxes = [...grid.querySelectorAll('.ws-chip, .btn.rounded-pill, .card')].map((block) => block.getBoundingClientRect());
    const frame = grid.getBoundingClientRect();
    const start = Math.min(...boxes.map((box) => box.left));
    return {
      left: start - frame.left,
      right: frame.right - Math.max(...boxes.map((box) => box.right)),
      fromHeading: start - (section.querySelector('h2') as Element).getBoundingClientRect().left,
      blocks: boxes.length,
    };
  });
}

/** Under a centred heading: as much blank on one side as on the other. */
function balanced(layout: Layout, where: string): void {
  expect(Math.abs(layout.left - layout.right), `${where}: ${JSON.stringify(layout)}`).toBeLessThanOrEqual(SLACK);
}

/** Under a heading at the start: the first block starts where the heading starts. */
function underItsHeading(layout: Layout, where: string): void {
  expect(Math.abs(layout.fromHeading), `${where}: ${JSON.stringify(layout)}`).toBeLessThanOrEqual(SLACK);
}

/** A visitor's look at the published page at each of the three sizes: the contact laid out as `check` asks, and its
 *  capture. */
async function laidOutAtEachSize(browser: Browser, name: string, check: (layout: Layout, where: string) => void): Promise<void> {
  for (const size of PUBLIC_SIZES) {
    const { context, page } = await visitor(browser, { width: size.width, height: size.height });
    try {
      await page.goto(`${A}/`);
      await expect(page.locator('[data-ep-section="contact"]')).toBeVisible();
      const layout = await contactLayout(page);
      expect(layout.blocks, `${name} at ${size.name}: nothing painted`).toBeGreaterThan(0);
      check(layout, `${name} at ${size.name}`);
      await atRest(page);
      await capture(page, `${KEY}-${name}-${size.name}`);
    } finally {
      await context.close();
    }
  }
}

const CASES = [
  ...TEMPLATES.map((template) => ({ template, contact: 'hours-only' })),
  ...Object.keys(CONTACTS)
    .filter((contact) => contact !== 'hours-only')
    .map((contact) => ({ template: 'classic', contact })),
  { template: 'bold', contact: 'whatsapp-and-socials-only' },
];

for (const { template, contact } of CASES) {
  const centred = CENTRED.has(template);
  const how = centred ? 'sits balanced under its centred heading' : 'starts where its heading starts';
  test(`${KEY}: in ${template}, the contact with ${contact.replaceAll('-', ' ')} ${how}`, async ({ browser }) => {
    await publishContact(template, CONTACTS[contact]);
    await laidOutAtEachSize(browser, `${contact}-${template}`, centred ? balanced : underItsHeading);
  });
}
