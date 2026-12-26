// flow: WEBSITE-F05 WEBSITE-F10 ONLINE_BOOKING-F01
// What the website's catalog says a service costs and lasts is what the booking page its «Book» opens tells, in each of
// the three sizes: in a business whose prices do not carry VAT, a cut that only Ana does, at her own 35,00 € and
// 75 minutes, reads «€42.35» (with its 21 %) and «75 min» on both.
import { expect, test } from '@playwright/test';

import { aMonday, REVIEW_SIZES } from './appointment-helpers';
import { capture } from './captures';
import { api } from './hub-api';
import { cast, keepTheBusiness, ownerAndCustomer } from './online-booking-helpers';
import { noHorizontalScroll, post, settled } from './service-helpers';
import { A } from './stack';
import { barLinkShown, forgetWebsiteAnswer, type Site, siteBackOffline } from './website-helpers';

const { named } = keepTheBusiness('E2E Web price');

test.describe.configure({ mode: 'serial' });

REVIEW_SIZES.forEach((vp, index) => {
  test(`the website's catalog tells what the booking page tells, with its VAT, at ${vp.label}`, async ({ browser }) => {
    const { context, booking: visitor, leave } = await ownerAndCustomer(browser, vp);
    const carried = (await api<{ default_tax_included: boolean }>(context, A, 'GET', '/sale/settings')).data.default_tax_included;
    const found = (await api<Site>(context, A, 'GET', '/website/site')).data;
    try {
      await post(context, '/sale/settings', { default_tax_included: false }, 200);
      const salon = await cast(context, named(vp.label), aMonday(index));
      const { service, member } = salon;
      await post(context, '/service/assignments/assign', { service_id: service.id, member_id: member.id, custom_price: 3500, custom_duration: 75 }, 200);
      const catalog = { ...found.content.catalog, hidden: false, source: 'service', category_ids: [], show_prices: true };
      expect((await api(context, A, 'POST', '/website/site', { template: found.template, theme: found.theme, content: { ...found.content, catalog } })).status).toBe(200);
      expect((await api(context, A, 'POST', '/website/site/publish')).status).toBe(200);
      forgetWebsiteAnswer('book');

      // The server paints the catalog and the page's bundle paints it again from the public read once it loads.
      const refreshed = visitor.waitForResponse((answer) => answer.url().endsWith('/api/website/public/catalog'));
      expect((await visitor.goto(`${A}/`))?.status()).toBe(200);
      await refreshed;
      const card = visitor.locator('[data-ep-block="catalog"] .card').filter({ hasText: service.name });
      await expect(card).toContainText('€42.35');
      await expect(card).toContainText('75 min');
      await expect(() => card.scrollIntoViewIfNeeded()).toPass();
      await noHorizontalScroll(visitor, `the website at ${vp.label}`);
      await settled(visitor);
      await capture(visitor, `website-catalog-price-paid-site-${vp.label}`);

      await barLinkShown(visitor, 'book');
      await visitor.locator('#ws-nav [data-ep-book]').click();
      const offered = visitor.locator(`[data-testid=ob-preview-service-${service.id}]`);
      await expect(offered).toContainText('€42.35 · 75 min');
      await offered.scrollIntoViewIfNeeded();
      await noHorizontalScroll(visitor, `the booking page at ${vp.label}`);
      await settled(visitor);
      await capture(visitor, `website-catalog-price-paid-book-${vp.label}`);
    } finally {
      await post(context, '/sale/settings', { default_tax_included: carried }, 200);
      await siteBackOffline(context, found);
      await leave();
    }
  });
});
