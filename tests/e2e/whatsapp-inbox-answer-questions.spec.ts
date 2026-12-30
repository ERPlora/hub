// flow: WHATSAPP_INBOX-F42 WHATSAPP_INBOX-F43 WHATSAPP_INBOX-F44
// «Answer questions», turned on from WhatsApp's settings, answers a customer who asks about the business: the menu she
// asks for reaches her after the assistant's words in messages of its own, written from the catalog, and what the
// assistant does not know leaves her conversation «Needs attention». With the real dependencies of an answer (this
// stack's Hub and SaaS and, behind it, the e2e's provider: README «El asistente»); `E2E-ASK answer …` stands for what the
// assistant hands over. In three sizes, in Spanish.
import { expect, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { confirmDialog, parkedEvent } from './flow-helpers';
import { api } from './hub-api';
import { appsOnForTheFile } from './local-owner-apps';
import { FLEET_SIZES, shown } from './page-on-view';
import { chats, relay } from './provider-helpers';
import { psql } from './psql';
import { localOwner } from './reports-local-auth';
import { noHorizontalScroll, settled } from './service-helpers';
import { A } from './stack';
import { answerSpec, customerWrites } from './whatsapp-answer-helpers';
import { cleanUp, e2ePhone, keepPhoto, PREFIX, restorePhoto } from './whatsapp-helpers';

const ANSWER = 'whatsapp_inbox/questions_from_whatsapp';
const PART = `${PREFIX}Tapas`;
const DISH = `${PREFIX}Croquetas`;
const HERS = 'Aquí tienes las tapas.';
const UNKNOWN = 'No lo sé: alguien del equipo te contesta por aquí.';
const FLOWS = "select id from flow_flow where recipe like 'whatsapp_inbox/%'";
const DISHES = `select id from inventory_product where name = '${DISH}'`;

const part = (page: Page, name: string) => shown(page).locator(`[data-testid=whatsapp-inbox-${name}]`);
/** What the assistant hands over in the turn that hears it. */
const handsOver = (answer: { text: string; catalog: string; for_the_team: string }) => `E2E-ASK answer ${JSON.stringify(answer)}`;

appsOnForTheFile(['inventory', 'flow', 'whatsapp_inbox']);

test.beforeAll(keepPhoto);
const provider = answerSpec(() => {
  psql(
    [
      `delete from flow_flowrun where flow_id in (${FLOWS})`,
      `delete from flow_flow where id in (${FLOWS})`,
      `delete from inventory_productcategory where product_id in (${DISHES})`,
      `delete from inventory_product where name = '${DISH}'`,
      `delete from inventory_category where name = '${PART}'`,
    ].join('; '),
  );
  cleanUp();
});
test.afterAll(restorePhoto);

async function asks(phone: string, text: string): Promise<string> {
  const message = await customerWrites(phone, text, `${PREFIX}Lucía`);
  await relay(parkedEvent(psql(`select id from flow_flow where recipe = '${ANSWER}'`)));
  return message.conversation_id;
}

for (const size of FLEET_SIZES) {
  const label = `${size.width}x${size.height}`;
  test(`«Contestar preguntas» sends the menu and leaves to the team what it does not know (${label})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await localOwner(browser, size, { language: 'es' });
    try {
      const category = await api<{ id: string }>(context, A, 'POST', '/inventory/categories', { name: PART });
      expect(category.status, JSON.stringify(category.data)).toBe(201);
      const dish = { name: DISH, sku: 'E2E-WA-CROQ', price: 850, tax_category_key: 'product.generic', category_ids: [category.data.id] };
      const made = await api(context, A, 'POST', '/inventory/products', dish);
      expect(made.status, JSON.stringify(made.data)).toBe(201);

      await page.goto('/whatsapp_inbox/settings');
      const card = part(page, 'autoreply-questions');
      await expect(card).toContainText('No reserva: lo que no sabe te lo deja a ti.');
      await part(page, 'autoreply-questions-on').click();
      await confirmDialog(page, 'Contestar preguntas');
      await expect(part(page, 'autoreply-questions-done')).toHaveText('Listo. Escríbete desde otro móvil: “¿a qué hora abrís?”.');
      await part(page, 'autoreply-questions-off').scrollIntoViewIfNeeded();
      await noHorizontalScroll(page, label);
      await settled(page);
      await capture(page, `whatsapp-answer-questions-settings-${label}`);

      const phone = e2ePhone();
      const before = chats(provider()).length;
      const conversation = await asks(phone, handsOver({ text: HERS, catalog: PART, for_the_team: '' }));
      expect(JSON.stringify(chats(provider())[before].body)).toContain(`- ${DISH} — 8,50`);
      await page.goto(`/whatsapp_inbox/inbox?conversation=${conversation}`);
      const sent = shown(page).locator('[data-testid=whatsapp-inbox-message][data-side=outbound]');
      await expect(sent).toHaveCount(3);
      await expect(sent.nth(1)).toContainText(HERS);
      await expect(sent.nth(2)).toContainText(PART);
      await expect(sent.nth(2)).toContainText(`${DISH} — 8,50`);
      expect(psql(`select needs_attention from whatsapp_inbox_conversation where id = '${conversation}'`)).toBe('f');
      await noHorizontalScroll(page, label);
      await settled(page);
      await capture(page, `whatsapp-answer-questions-menu-${label}`);

      await asks(phone, handsOver({ text: UNKNOWN, catalog: '', for_the_team: 'Si hay terraza' }));
      await expect(sent.last()).toContainText(UNKNOWN);
      await expect(sent).toHaveCount(4);
      expect(psql(`select needs_attention from whatsapp_inbox_conversation where id = '${conversation}'`)).toBe('t');
    } finally {
      await context.close();
    }
  });
}
