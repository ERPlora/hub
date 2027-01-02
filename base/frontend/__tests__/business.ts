// What the platform's `base.business.get` answers, for the tests of base and of every app whose screens paint the
// business's money: one fixture, so a field the business gains is added once. Free of side effects: an app's test
// helper imports it without mounting base.
import type { BusinessOut } from '../../../frontend/generated/operation-types/base';

/** A business in Spain, in euros; `fields` change it. */
export function business(fields: Partial<BusinessOut> = {}): BusinessOut {
  return {
    name: 'Bar Pepe',
    country: 'ES',
    country_name: 'Spain',
    timezone: 'Europe/Madrid',
    language: 'es',
    language_name: 'Spanish',
    currency: 'EUR',
    currency_label: 'EUR · Euro',
    currency_decimals: 2,
    demo: false,
    settings_url: 'https://erplora.com/hubs/bar-pepe/settings',
    logo_url: '',
    logo_print_url: '',
    ...fields,
  };
}

/** A business in Poland: it pays in złoty. */
export const POLISH: Partial<BusinessOut> = { country: 'PL', country_name: 'Poland', currency: 'PLN', currency_label: 'PLN · Polish Zloty' };

/** A business in Japan: its yen has no decimals, so «1500» read before it answers would be 150000. */
export const IN_YEN: Partial<BusinessOut> = { country: 'JP', country_name: 'Japan', currency: 'JPY', currency_label: 'JPY · Japanese Yen', currency_decimals: 0 };
