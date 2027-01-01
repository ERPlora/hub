// flow: EMAIL_INBOX-F28 EMAIL_INBOX-F29
// The head of a scheduled reply at the end of its thread, against the run's fake mail servers
// (email-inbox-helpers.ts): on a phone who scheduled it, to whom and the rest of its card read whole, no word of a
// name broken, neither there nor in the contact's at the top, with when it was written and its three icons on a
// line of their own under them, as in the thread's other emails; on a tablet and at a desk, beside the name. In
// Spanish and in English, with a name of two words, one of a single long word and a long recipient. The rest of
// the conversation is the walk's of every screen (screens-text-fits.spec.ts).
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { inboxWithCustomerEmail, openContact, openedConversation, ownerAt } from './email-inbox-helpers';
import { A } from './stack';
import { settled } from './still';
import { inRoboto } from './one-font';
import { cutTexts } from './text-cut';

const RUN = Date.now();
const PHONES = [
  { label: '360x780', width: 360, height: 780 },
  { label: '375x667', width: 375, height: 667 },
  { label: '412x915', width: 412, height: 915 },
];
const WIDE = [
  { label: '820x1180', width: 820, height: 1180 },
  { label: '1440x900', width: 1440, height: 900 },
];
/** Who schedules it. */
const AUTHORS = [
  { of: 'two words', first_name: 'Fernanda', last_name: 'Montesinos' },
  { of: 'one long word', first_name: 'Maximilianacristina', last_name: '' },
];
/** Who wrote the email it answers, at the top of the conversation beside four icons. */
const CONTACT = 'Maximilianacristina Ferrer';
const RECIPIENT = { address: `administracion.${RUN}@asesoria-fiscal-castellana.example`, name: 'Concepción Arrieta Benavente' };

inboxWithCustomerEmail('citas@salon.example', {
  from: `${CONTACT} <maxi.${RUN}@cliente.example>`,
  subject: `Cena de empresa ${RUN}`,
  messageId: `cabecera-${RUN}@cliente.example`,
  text: '¿Tenéis sitio el viernes para 20?',
});

interface Name {
  first_name: string;
  last_name: string;
}

async function calledInMyProfile(context: BrowserContext, { first_name, last_name }: Name): Promise<void> {
  const set = await api(context, A, 'POST', '/me/profile/update', { first_name, last_name });
  expect(set.status, JSON.stringify(set.data)).toBe(200);
}

/** A reply to the customer's email, scheduled for tomorrow. */
async function scheduleReply(context: BrowserContext): Promise<void> {
  const listed = await api<{ rows: { id: string }[] }>(context, A, 'GET', `/email_inbox/conversations?search=${RUN}`);
  const reply = { send_key: crypto.randomUUID(), version: 0, conversation_id: listed.data.rows[0].id, to: [RECIPIENT], text: 'Sí, os esperamos.' };
  const saved = await api<{ id: string; version: number }>(context, A, 'POST', '/email_inbox/drafts/save', reply);
  const later = { id: saved.data.id, version: saved.data.version, send_at: new Date(Date.now() + 86_400_000).toISOString() };
  expect((await api(context, A, 'POST', '/email_inbox/drafts/schedule', later)).status).toBe(200);
}

/** The words of `text` painted over more than one line. */
function brokenWords(text: Locator): Promise<string[]> {
  return text.evaluate((el) => {
    const node = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode() as Text;
    return [...node.data.matchAll(/\S+/g)].flatMap((word) => {
      const range = document.createRange();
      range.setStart(node, word.index);
      range.setEnd(node, word.index + word[0].length);
      return new Set([...range.getClientRects()].map((line) => Math.round(line.top))).size > 1 ? [word[0]] : [];
    });
  });
}

/** Whether when `card` was written and its icons are under whom it goes to or beside who wrote it, inside the card. */
async function iconsAt(card: Locator): Promise<'under' | 'beside' | 'over' | 'out'> {
  const boxOf = (part: string) => card.locator(`[data-testid=email-inbox-scheduled-${part}]`).evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);
  const [when, first, last, from, to] = await Promise.all(['when', 'send-now', 'cancel', 'from', 'to'].map(boxOf));
  const edge = await card.evaluate((el) => el.getBoundingClientRect().right);
  if (last.right > edge || when.right > first.left) return 'out';
  if (Math.min(when.top, first.top) >= to.bottom) return 'under';
  return when.left >= Math.max(from.right, to.right) && first.top < from.bottom ? 'beside' : 'over';
}

test.beforeAll(async ({ browser }) => scheduleReply((await ownerAt(browser)).context));
test.afterAll(async ({ browser }) => calledInMyProfile((await ownerAt(browser)).context, { first_name: '', last_name: '' }));

async function opened(page: Page, author: Name): Promise<Locator> {
  await openContact(page, CONTACT);
  expect(await inRoboto(page)).toBe(true);
  const card = openedConversation(page).locator('[data-testid=email-inbox-scheduled]');
  await expect(card.locator('[data-testid=email-inbox-scheduled-from]')).toHaveText(`${author.first_name} ${author.last_name}`.trim());
  return card;
}

for (const language of ['es', 'en']) {
  for (const author of AUTHORS) {
    test(`a scheduled reply by a name of ${author.of} reads whole on a phone, its icons under it, in ${language}`, async ({ browser }) => {
      const { context, page } = await ownerAt(browser);
      await calledInMyProfile(context, author);
      await context.addCookies([{ name: 'django_language', value: language, domain: new URL(A).hostname, path: '/' }]);
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('lang', new RegExp(`^${language}`));
      const card = await opened(page, author);
      const names = [card.locator('[data-testid=email-inbox-scheduled-from] strong'), openedConversation(page).locator('[data-testid=email-inbox-head-contact] strong')];
      const seen: Record<string, unknown> = {};
      for (const { label, ...size } of [...PHONES, ...WIDE]) {
        await page.setViewportSize(size);
        await settled(page);
        await card.scrollIntoViewIfNeeded();
        seen[label] = { icons: await iconsAt(card), broken: (await Promise.all(names.map(brokenWords))).flat(), cut: await cutTexts(page, '', '[data-testid=email-inbox-scheduled]') };
        await capture(page, `email-inbox-scheduled-head-${language}-${author.of.replaceAll(' ', '-')}-${label}`);
      }
      const whole = (icons: string) => ({ icons, broken: [], cut: [] });
      expect(seen).toEqual({
        ...Object.fromEntries(PHONES.map(({ label }) => [label, whole('under')])),
        ...Object.fromEntries(WIDE.map(({ label }) => [label, whole('beside')])),
      });
    });
  }
}
