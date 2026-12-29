// flow: assistant-card (BASE-F97 SALE-F01 INVENTORY-F02 INVENTORY-F26 BASE-F75 WEBSITE-F01)
// The card says what the write does not send in so many words, as each screen says it: a cash charge, what was handed
// over and the change, as the charge sheet; a new price alone of a product sold by the kilo, per kg, as the till; a move
// to the top folder of a file the run puts in a folder of its own, where it goes, as the «Move to…» dialog of Files (a
// path that does not exist gets no card, as Files would refuse it); and a save of the website, only the sections that
// change, though the assistant sends each photo by its id alone. Each card is cancelled: nothing changes.
import { expect, type Page, test } from '@playwright/test';

import { api } from './hub-api';
import { A } from './stack';
import { literally, seenUnder } from './assistant-card-helpers';
import { askForACard, leave, openPanelInSpanish, signedInWith } from './assistant-panel';
import { post } from './pricing-helpers';
import { panelSpec } from './provider-helpers';
import { photo, type Site, siteAsFound } from './website-helpers';

panelSpec();

const seenAtEachSize = seenUnder('FIX-HUB-2654-CARD-UNSENT-DATA');
const NEEDED = ['customer', 'tax', 'sale', 'inventory', 'website'];
/** A photo of the website's own, uploaded as the editor uploads one. */
async function uploaded(page: Page, filename: string, hue: number): Promise<{ id: string; url: string }> {
  const data = (await photo(page, filename, hue)).toString('base64');
  const image = await post<{ id: string; url: string }>(page.context(), '/website/images', {
    filename,
    content_type: 'image/jpeg',
    data_base64: data,
  });
  return { id: image.id, url: image.url };
}

test('BASE-F97 — in Spanish the card says what the write does not send, as each screen says it', async ({ browser }) => {
  const { context, page, turnedOn } = await signedInWith(browser, NEEDED);
  await openPanelInSpanish(page);

  const charge = {
    idempotency_key: `e2e-handed-${Date.now().toString(36)}`,
    open_lines: [{ unit_price: 6080, tax_category_key: 'service.generic', name: 'E2E Menú' }],
    payments: [{ method: 'Efectivo', tendered: 7000 }],
  };
  await askForACard(page, `E2E-ASK sale__sale__complete ${JSON.stringify(charge)}`);
  await seenAtEachSize(page, /Pagos: Efectivo · 60,80\s€.*Entregado: 70,00\s€.*Cambio: 9,20\s€/, 'cash-handed-over');

  const prawns = await post<{ id: string }>(context, '/inventory/products', {
    name: 'E2E Gambas al peso',
    sku: `E2E-GAM-${Date.now().toString(36)}`,
    price: 4500,
    unit: 'kg',
    tax_category_key: 'product.generic',
  });
  await askForACard(page, `E2E-ASK inventory__product__update ${JSON.stringify({ id: prawns.id, price: 5000 })}`);
  await seenAtEachSize(page, /E2E Gambas al peso · Precio por kg: 50,00\s€/, 'price-per-kg');
  await post(context, '/inventory/products/delete', { id: prawns.id }, 200);

  const folder = `Facturas E2E ${Date.now().toString(36)}`;
  expect((await api(context, A, 'POST', '/files/folder', { parent: '', name: folder })).status).toBe(200);
  const march = { folder, name: 'E2E marzo.pdf', content_base64: Buffer.from('%PDF-1.4\n% E2E marzo\n').toString('base64') };
  expect((await api(context, A, 'POST', '/files/upload', march)).status).toBeLessThan(300);
  await askForACard(page, `E2E-ASK base__file__move ${JSON.stringify({ path: `${folder}/E2E marzo.pdf`, to: '' })}`);
  await seenAtEachSize(page, literally(`${folder}/E2E marzo.pdf · Mover a: Archivos`), 'top-folder');
  expect((await api(context, A, 'POST', '/files/delete', { path: folder })).status).toBe(200);

  const found = await api<Site>(context, A, 'GET', '/website/site');
  expect(found.status).toBe(200);
  const cover = await uploaded(page, 'e2e-portada.jpg', 20);
  const gallery = await uploaded(page, 'e2e-sala.jpg', 200);
  const content = found.data.content;
  const saved = await api<Site>(context, A, 'POST', '/website/site', {
    template: found.data.template,
    theme: found.data.theme,
    content: { ...content, hero: { ...content.hero, cover }, gallery: { ...content.gallery, images: [gallery] } },
  });
  expect(saved.status, JSON.stringify(saved.data)).toBe(200);
  const byId = {
    ...content,
    hero: { ...content.hero, cover: { id: cover.id } },
    gallery: { ...content.gallery, images: [{ id: gallery.id }] },
    reviews: { ...content.reviews, place_ref: 'https://maps.app.goo.gl/e2eResenas' },
  };
  const save = { template: found.data.template, theme: found.data.theme, content: byId };
  await askForACard(page, `E2E-ASK website__site__save ${JSON.stringify(save)}`);
  await seenAtEachSize(page, literally('Página web: Contenido: Reseñas de Google (Enlace de Google Maps o Place ID)'), 'website-sections');
  await siteAsFound(context, found.data);

  await leave(context, turnedOn);
});
