// The assistant's card of a write whose list carries its own settings says each item in the words of its app's screen,
// never «Tramos: 2 elementos» nor «Líneas: 2 elementos»: the tiers of a discount by quantity as the Discount rules
// table paints them, the tax rules created at once as the Rules list names them with what changes their meaning, and
// the lines of a check with their modifiers and whether they are on the house. End to end with the stack's SaaS gateway
// and the e2e's provider (assistant-provider.ts, `E2E-ASK <tool> <JSON>`): the SaaS must be seeded with it (README of
// this folder, «El asistente»). Every card is cancelled: nothing is created but the product and the modifiers the
// check names (SKU and names `E2ELST…`), which go away before and after; the apps it turns on are turned off again.
// flow: PRICING-F10 TAX-F12 SALE-F20 BASE-F97

import { type BrowserContext, test } from '@playwright/test';

import { askedFor, cardSpec, literally, seenUnder } from './assistant-card-helpers';
import { openPanelAtTheDesk, ownerIn } from './assistant-panel';
import { psql } from './helpers';
import { createProduct, post, stamp } from './pricing-helpers';

const KEY = 'FIX-HUB-ASSISTANT-CARD-COUNTS-LISTS';
/** Tiers need Price lists; a check, Sales; its modifiers, Modifiers. */
const NEEDED = ['tax', 'inventory', 'customer', 'pricing', 'sale', 'modifier'];
const PREFIX = 'E2ELST';
const seen = seenUnder(KEY);

function cleanUp(): void {
  const groups = `select id from modifier_modifiergroup where name like '${PREFIX}%'`;
  const products = `select id from inventory_product where sku like '${PREFIX}%'`;
  psql(
    [
      `delete from modifier_modifieroption where group_id in (${groups})`,
      `delete from modifier_modifiergroup where name like '${PREFIX}%'`,
      `delete from inventory_stockmovement where product_id in (${products})`,
      `delete from inventory_product where sku like '${PREFIX}%'`,
    ].join('; '),
  );
}

cardSpec(NEEDED, cleanUp);

const TIERS = [
  { min_quantity: '10', percent: '5' },
  { min_quantity: '20.5', percent: '7.5' },
];
const RULES = [
  { country_code: 'ES', tax_category_key: 'restaurant.food', rate_pct: '10' },
  {
    country_code: 'ES',
    region_code: 'ES-CN',
    tax_category_key: 'restaurant.food',
    rate_pct: '0',
    tax_type: 'igic',
    operation_class: 'exempt',
    exempt_reason: 'E1',
    regime_key: '02',
  },
];

const SAID = {
  es: {
    // «20,5» carries a comma: the card tells its items apart by a semicolon.
    tiers: /Tramos: 10\+: 5\s%; 20,5\+: 7,5\s%/,
    rules: /Restauración — comida · España \(ES-CN\) · 0\s% · IGIC \(Canarias\) · Exenta · Causa de exención: E1 · Régimen: 02/,
    gift: 'Invitación: Cumpleaños',
  },
  en: {
    tiers: /Tiers: 10\+: 5%, 20\.5\+: 7\.5%/,
    rules: /Restaurant — food · Spain \(ES-CN\) · 0% · IGIC \(Canary Islands\) · Exempt · Exemption cause: E1 · Regime: 02/,
    gift: 'Comp: Birthday',
  },
};

/** A burger with two extras, through the apps' own APIs. */
async function aBurger(context: BrowserContext) {
  const tag = stamp();
  const name = `${PREFIX} Hamburguesa ${tag}`;
  const product = await createProduct(context, name, `${PREFIX}-${tag}`, 1200);
  const group = await post<{ id: string }>(context, '/modifier/groups', { name: `${PREFIX} Extras ${tag}`, max_choices: 4 });
  const cheese = await post<{ id: string; name: string }>(context, '/modifier/options', { group_id: group.id, name: `${PREFIX} Queso`, price_delta: 100 });
  const bacon = await post<{ id: string; name: string }>(context, '/modifier/options', { group_id: group.id, name: `${PREFIX} Bacon`, price_delta: 150 });
  return { id: product.id, name, options: [cheese, bacon] };
}

for (const language of ['es', 'en'] as const) {
  const said = SAID[language];

  test(`assistant-card-lists — in ${language}, each tier, tax rule and check line is said, never counted`, async ({ browser }) => {
    const [context, page] = await ownerIn(browser, language);
    const burger = await aBurger(context);
    await openPanelAtTheDesk(page);

    await askedFor(page, 'pricing__rule__create', { code: `${PREFIX}${stamp()}`, name: 'Volumen', rule_type: 'tiered', tiers: TIERS });
    await seen(page, said.tiers, `tiers-${language}`);

    await askedFor(page, 'tax__rule__bulk_create', { rules: RULES });
    await seen(page, said.rules, `rules-${language}`);

    const [cheese, bacon] = burger.options;
    const lines = [
      { product_id: burger.id, quantity: '2', option_ids: [cheese.id, bacon.id] },
      { product_id: burger.id, is_gift: true, gift_reason: language === 'es' ? 'Cumpleaños' : 'Birthday' },
    ];
    await askedFor(page, 'sale__order__open', { label: `${PREFIX} Barra`, lines });
    const line = `${burger.name} (${cheese.name}, ${bacon.name}) · 2; ${burger.name} · ${said.gift}`;
    await seen(page, literally(line), `lines-${language}`);
    await context.close();
  });
}
