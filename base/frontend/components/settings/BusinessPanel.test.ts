import type { SessionMe } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EMPLOYEE, errorFrame, flush, installedApp, leaveInstalledApp, mountBase, OWNER, subId, tap } from '../../__tests__/mount-base';
import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import BusinessPanel from './BusinessPanel.vue';

const BUSINESS: BusinessOut = {
  name: 'Peluquería Ana',
  country: 'ES',
  country_name: 'España',
  timezone: 'Atlantic/Canary',
  language: 'es',
  language_name: 'Español',
  currency: 'EUR',
  currency_label: 'EUR · Euro',
  currency_decimals: 2,
  demo: false,
  settings_url: 'https://erplora.com/businesses/0199/settings',
  logo_url: '',
  logo_print_url: '',
};

const withInvoice = (session: SessionMe, state: 'on' | 'off' = 'on'): SessionMe => ({
  ...session,
  apps: [{ label: 'invoice', state }],
  permissions: [...session.permissions, 'invoice.manage_issuer'],
});

async function panel(options: { session?: SessionMe; business?: BusinessOut | null; locale?: 'en' | 'es' } = {}) {
  const m = await mountBase(BusinessPanel, {
    session: options.session ?? withInvoice(OWNER),
    locale: options.locale ?? 'es',
    routes: ['/invoice/issuer', '/apps'],
  });
  const call = await m.live();
  if (options.business !== null) await m.result(call, 'base.business.get', options.business ?? BUSINESS);
  return { ...m, call };
}

type Wrapper = Awaited<ReturnType<typeof panel>>['wrapper'];
/** A part of a row (`value`, `title`, `hint`): Ionic's hydrated elements give happy-dom no text of their own. */
const part = (wrapper: Wrapper, row: string, which: 'value' | 'title' | 'hint') =>
  wrapper.get(`[data-testid="business-${row}"] [data-testid="settings-row-${which}"]`).text();
const value = (wrapper: Wrapper, row: string) => part(wrapper, row, 'value');
/** The «Change on erplora.com» link: an ion-button, whose href, target and rel are its properties. */
const changeLink = (wrapper: Wrapper) =>
  wrapper.get('[data-testid="business-change"]').element as HTMLElement & { href: string; target: string; rel: string };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
  vi.setSystemTime(new Date('2026-10-24T09:30:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
  leaveInstalledApp();
  document.body.innerHTML = '';
});

describe('BusinessPanel', () => {
  it('shows the business as erplora.com registered it, each value named in the person’s language', async () => {
    const m = await panel();
    expect(m.wrapper.get('h2').text()).toBe('Tu negocio');
    expect(value(m.wrapper, 'name')).toBe('Peluquería Ana');
    expect(value(m.wrapper, 'country')).toBe('España');
    expect(value(m.wrapper, 'currency')).toBe('EUR · Euro');
    expect(value(m.wrapper, 'language')).toBe('Español');
    // The zone as erplora.com names it where it is picked, with the time it is there now (Canary Islands: UTC+1 in
    // October).
    expect(value(m.wrapper, 'timezone')).toBe('Canarias (hora de Europa occidental) · 10:30');
    expect(part(m.wrapper, 'language', 'title')).toBe('Idioma del negocio');
    expect(part(m.wrapper, 'language', 'hint')).toBe('El de quien no haya elegido el suyo');
    expect(part(m.wrapper, 'currency', 'hint')).toBe('La de su país, para precios y totales');
  });

  it('the time of the zone goes on by itself while the screen is open', async () => {
    const m = await panel();
    vi.advanceTimersByTime(30 * 60 * 1000);
    await flush();
    expect(value(m.wrapper, 'timezone')).toBe('Canarias (hora de Europa occidental) · 11:00');
  });

  it('writes the time of the zone as the language does, as every other time of the Hub (hub#3048)', async () => {
    const m = await panel({ locale: 'en' });
    expect(value(m.wrapper, 'timezone').replace(/\s/g, ' ')).toBe('Canaries (Western European Time) · 10:30 AM');
    vi.setSystemTime(new Date('2026-10-24T08:05:00Z'));
    const es = await panel();
    expect(value(es.wrapper, 'timezone')).toBe('Canarias (hora de Europa occidental) · 9:05');
  });

  it('names the zone by its city in the person’s language, never by its identifier', async () => {
    const business = { ...BUSINESS, timezone: 'Europe/Madrid' };
    const es = await panel({ business });
    expect(value(es.wrapper, 'timezone')).toBe('Madrid (hora de Europa central) · 11:30');
    const en = await panel({ business, locale: 'en' });
    expect(value(en.wrapper, 'timezone').replace(/\s/g, ' ')).toBe('Madrid (Central European Time) · 11:30 AM');
  });

  it('a zone the browser does not know is shown as it is, without a time', async () => {
    const m = await panel({ business: { ...BUSINESS, timezone: 'Mars/Olympus' } });
    expect(value(m.wrapper, 'timezone')).toBe('Mars/Olympus');
  });

  it('an owner or an administrator changes them on erplora.com, in a new tab; nothing here is a field', async () => {
    const m = await panel();
    expect(m.wrapper.get('[data-testid="business-change-label"]').text()).toBe('Cambiar en erplora.com');
    const change = changeLink(m.wrapper);
    expect([change.href, change.target, change.rel]).toEqual([BUSINESS.settings_url, '_blank', 'noopener']);
    expect(m.wrapper.get('[data-testid="business-where"]').text()).toBe(
      'El nombre, la zona horaria y el idioma se cambian en erplora.com. El país no cambia una vez listo el negocio.',
    );
    const registered = m.wrapper.findAll('.settings-business__card')[0];
    expect(registered.findAll('ion-input, ion-select, input, select')).toHaveLength(0);
  });

  it('below, the business’s logo, which whoever runs it uploads here', async () => {
    const m = await panel({ business: { ...BUSINESS, logo_url: '/p/media/hub/logo/0123456789abcdef.png', logo_print_url: '/p/media/hub/logo/0123456789abcdef.print.png' } });
    const card = m.wrapper.get('[data-testid="business-logo-card"]');
    expect(card.get('[data-testid="business-logo-image"]').attributes('src')).toBe('/p/media/hub/logo/0123456789abcdef.png');
    expect(card.get('[data-testid="business-logo-print-label"]').text()).toBe('Así sale en el papel');
  });

  // The installed app's webview opens nothing on a `_blank` link.
  it('in the installed app «Change on erplora.com» opens the system browser; the Google Play copy has none', async () => {
    const invoke = installedApp('direct');
    const m = await panel();
    await flush();
    const click = tap(changeLink(m.wrapper));
    await flush();
    expect(click.defaultPrevented).toBe(true);
    expect(invoke).toHaveBeenCalledWith('open_external_url', { url: BUSINESS.settings_url });
    m.wrapper.unmount();

    leaveInstalledApp();
    installedApp('play');
    const play = await panel();
    await flush();
    expect(play.wrapper.find('[data-testid="business-change"]').exists()).toBe(false);
    expect(play.wrapper.get('[data-testid="business-where"]').text()).toBe(
      'El nombre, la zona horaria y el idioma se cambian en erplora.com. El país no cambia una vez listo el negocio.',
    );
  });

  it('whoever does not run the hub reads them, and is told who changes them', async () => {
    const m = await panel({ session: EMPLOYEE });
    expect(m.wrapper.find('[data-testid="business-change"]').exists()).toBe(false);
    expect(m.wrapper.get('[data-testid="business-where"]').text()).toBe(
      'Solo el propietario o un administrador los cambian, en erplora.com.',
    );
  });

  it('a demo has no business on erplora.com: nothing to change, and a country it has not got reads «—»', async () => {
    const demo = { ...BUSINESS, name: '', country: '', country_name: '', demo: true, settings_url: '' };
    const m = await panel({ business: demo });
    expect(m.wrapper.find('[data-testid="business-change"]').exists()).toBe(false);
    expect(m.wrapper.get('[data-testid="business-where"]').text()).toBe(
      'Esta demo no tiene un negocio en erplora.com: sus datos no se cambian.',
    );
    expect(value(m.wrapper, 'name')).toBe('—');
    expect(value(m.wrapper, 'country')).toBe('—');
  });

  it.each([
    ['es', 'Este es el negocio de ERPlora: estos datos los pone ERPlora en su servidor y no se cambian aquí ni en erplora.com.'],
    ['en', 'This is ERPlora’s business: ERPlora sets these details on its server, and they are changed neither here nor on erplora.com.'],
  ] as const)('ERPlora’s own business says who sets them, to everyone and with no link (%s)', async (locale, said) => {
    for (const session of [withInvoice(OWNER), EMPLOYEE]) {
      const m = await panel({ locale, session, business: { ...BUSINESS, name: 'ERPLORA CLOUD SL', settings_url: '' } });
      expect(m.wrapper.get('[data-testid="business-where"]').text()).toBe(said);
      expect(m.wrapper.find('[data-testid="business-change"]').exists()).toBe(false);
      expect(value(m.wrapper, 'name')).toBe('ERPLORA CLOUD SL');
      m.wrapper.unmount();
    }
  });

  it('in English, the same rows with their English names', async () => {
    const m = await panel({ locale: 'en', business: { ...BUSINESS, country_name: 'Spain', language_name: 'Spanish' } });
    expect(m.wrapper.get('h2').text()).toBe('Your business');
    expect(part(m.wrapper, 'country', 'title')).toBe('Country');
    expect(value(m.wrapper, 'country')).toBe('Spain');
    expect(m.wrapper.get('[data-testid="business-change-label"]').text()).toBe('Change on erplora.com');
  });

  it('«Fiscal data» opens Invoicing’s issuer, where the invoices take it from', async () => {
    const m = await panel();
    expect(part(m.wrapper, 'fiscal', 'title')).toBe('Datos fiscales');
    expect(part(m.wrapper, 'fiscal', 'hint')).toBe('Razón social, NIF y domicilio: los que usan las facturas');
    await m.wrapper.get('[data-testid="business-fiscal"]').trigger('click');
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/invoice/issuer');
  });

  it('without Invoicing on, «Fiscal data» says to install it and opens Apps on «Add apps», where an app that is off is', async () => {
    const m = await panel({ session: OWNER });
    expect(part(m.wrapper, 'fiscal', 'hint')).toBe('Instala la app Facturación para escribir los datos fiscales');
    await m.wrapper.get('[data-testid="business-fiscal"]').trigger('click');
    await flush();
    expect(m.router.currentRoute.value.fullPath).toBe('/apps#all');
  });

  it('whoever may not write the issuer is not offered it', async () => {
    const m = await panel({ session: { ...EMPLOYEE, apps: [{ label: 'invoice', state: 'on' }] } });
    expect(m.wrapper.find('[data-testid="business-fiscal"]').exists()).toBe(false);
  });

  it('while it loads: «Loading the business’s data…», and no row painted empty', async () => {
    const m = await panel({ business: null });
    expect(m.wrapper.get('[data-testid="business-loading-text"]').text()).toBe('Cargando los datos del negocio…');
    expect(m.wrapper.find('[data-testid="business-name"]').exists()).toBe(false);
  });

  it('a reading that failed says so with «Retry», never a blank card', async () => {
    const m = await panel({ business: null });
    m.call.push(errorFrame(subId(m.client, 'base.business.get'), 'internal'));
    await flush();
    const failed = m.wrapper.get('[data-testid="business-error"]');
    expect(failed.text()).toContain('No se pudieron cargar los datos del negocio');
    expect(m.wrapper.find('[data-testid="business-retry"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-testid="business-name"]').exists()).toBe(false);
  });
});
