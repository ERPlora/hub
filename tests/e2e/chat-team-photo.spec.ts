// flow: CHAT-F03
// A photo a customer sent, pressed by the team in its conversation inside the installed app (its bridge simulated,
// system-back-helpers.ts), in a hidden Chrome: it opens whole in a viewer over the conversation, the page's address
// does not change and no tab opens; Android's Back closes the viewer alone, and again the conversation, back to the
// list. In a browser it opens the same way and the viewer's button saves it under its name. A PDF the customer sent opens
// in the same viewer, under its name and saved under it, and in no tab (a tab could only name it with a code). Captured
// at the three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import {
  atEachSize,
  chatPage,
  chatSpec,
  conversationOf,
  conversationRow,
  conversationWindow,
  openChat,
  photo,
  sendButton,
  startChat,
  teamAt,
} from './chat-helpers';
import { onePagePdf } from './pdf-file';
import { A } from './stack';
import { insideTheApp, pressBack } from './system-back-helpers';

test.describe.configure({ mode: 'serial' });

const run = chatSpec();
const email = `foto.${Date.now()}@cliente.example`;
const viewer = (page: Page) => page.getByTestId('file-preview');
const picture = (page: Page) => viewer(page).getByTestId('file-preview-image');

/** The customer's conversation open in its window, with the photo in the thread; returns the address it is at. */
async function conversationOpen(page: Page, id: string): Promise<string> {
  await conversationRow(page, id).click();
  await expect(conversationWindow(page).getByTestId('support-chat-image').locator('img')).toBeVisible({ timeout: 30_000 });
  return page.url();
}

/** The photo pressed shows whole in the viewer, over the page it was pressed on. */
async function pressPhoto(page: Page, address: string): Promise<void> {
  await conversationWindow(page).getByTestId('support-chat-image').click();
  await expect(viewer(page).getByTestId('file-preview-title')).toHaveText('color.png');
  await expect(picture(page)).toBeInViewport({ ratio: 1 });
  expect(await picture(page).evaluate((img: HTMLImageElement) => img.naturalWidth), 'the photo itself').toBe(480);
  expect(page.url(), 'the window never leaves the page').toBe(address);
}

test('CHAT-F03: a photo opens over the conversation in the installed app, and Back returns to it', async ({ browser }) => {
  const { page: customer } = run.customer;
  await openChat(customer);
  await startChat(customer, email, 'Hola, os mando una foto.');
  await chatPage(customer).getByTestId('support-chat-attach-input').setInputFiles(await photo(customer, 'color.png'));
  await sendButton(customer).click();
  await expect(chatPage(customer).getByTestId('support-chat-image')).toBeVisible({ timeout: 30_000 });

  const { context, page } = await teamAt(browser, '/');
  const { id } = (await conversationOf(context, email))!;
  await insideTheApp(page);
  await page.goto(`${A}/chat/conversations`);
  const address = await conversationOpen(page, id);
  await pressPhoto(page, address);
  expect(context.pages(), 'no tab of its own').toHaveLength(1);
  const dimmed = () => viewer(page).locator('ion-backdrop').evaluate((el) => Number(getComputedStyle(el).opacity));
  await expect.poll(dimmed, { message: 'the conversation behind it, dimmed' }).toBeGreaterThan(0.2);
  await atEachSize(page, 'team-photo', () => expect(picture(page)).toBeInViewport({ ratio: 1 }));

  await pressBack(page);
  await expect(viewer(page), 'Back closes the photo').toBeHidden();
  await expect(conversationWindow(page).getByTestId('support-chat-image'), 'and leaves the conversation').toBeVisible();
  expect(page.url()).toBe(address);
  await pressBack(page);
  await expect(conversationWindow(page), 'again, the conversation').toBeHidden();
  await expect(conversationRow(page, id)).toBeVisible();
});

test('CHAT-F03: in a browser the photo opens the same way, and the viewer saves it', async ({ browser }) => {
  const { context, page } = await teamAt(browser, '/chat/conversations');
  const { id } = (await conversationOf(context, email))!;
  await pressPhoto(page, await conversationOpen(page, id));
  expect(context.pages()).toHaveLength(1);
  const saved = page.waitForEvent('download');
  await viewer(page).getByTestId('file-preview-download').click();
  expect((await saved).suggestedFilename()).toBe('color.png');
  await viewer(page).getByTestId('file-preview-close').click();
  await expect(viewer(page)).toBeHidden();
  await expect(conversationWindow(page).getByTestId('support-chat-image')).toBeVisible();
});

test('CHAT-F03: a PDF the customer sent opens in the same viewer under its name, which saves it under that name', async ({ browser }) => {
  const { page: customer } = run.customer;
  const pdf = { name: 'justificante-cita.pdf', mimeType: 'application/pdf', buffer: onePagePdf('Justificante de la cita') };
  await chatPage(customer).getByTestId('support-chat-attach-input').setInputFiles(pdf);
  await sendButton(customer).click();
  await expect(chatPage(customer).getByTestId('support-chat-file').filter({ hasText: pdf.name })).toBeVisible({ timeout: 30_000 });

  const { context, page } = await teamAt(browser, '/chat/conversations');
  const { id } = (await conversationOf(context, email))!;
  await conversationRow(page, id).click();
  await conversationWindow(page).getByTestId('support-chat-file').filter({ hasText: pdf.name }).click();
  const drawn = viewer(page).getByTestId('file-preview-pdf').locator('canvas');
  await expect(viewer(page).getByTestId('file-preview-title')).toHaveText(pdf.name);
  await expect(drawn).toHaveCount(1);
  expect(context.pages(), 'no tab of its own').toHaveLength(1);
  await atEachSize(page, 'team-pdf', () => expect(drawn).toBeVisible());
  const saved = page.waitForEvent('download');
  await viewer(page).getByTestId('file-preview-download').click();
  expect((await saved).suggestedFilename()).toBe(pdf.name);
  await viewer(page).getByTestId('file-preview-close').click();
  await expect(viewer(page)).toBeHidden();
  await expect(conversationWindow(page).getByTestId('support-chat-file').filter({ hasText: pdf.name })).toBeVisible();
});
