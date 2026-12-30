// VeriFactu → Settings (VERIFACTU-F04, F08–F12; the old `erp-verifactu-settings`): «Sending» (the route the records go
// by, said and never chosen, and the AEAT environment with «Go live» / «Back to testing», each asking first), «Live test»
// («Test the connection», presenting nothing, and «Create test invoice» in testing) and «Responsible declaration»
// (the signed declaration and the identifying data of this system).
import { toastSuccess } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { outOfTheApp } from '../../../../base/frontend/__tests__/app-download';
import { expectTapOpensInTheSystemBrowser, insideTheInstalledApp } from '../__tests__/system-browser';
import { CONFIG as STARTING_CONFIG, CONFIG_WITHOUT_ERPLORA_ROUTE, LOADED_CERTIFICATE } from '../__tests__/config-fixture';
import { ACCOUNTANT, click, EMPLOYEE, type MountOptions, mountVerifactu } from '../__tests__/mount-verifactu';
import type { DiagnosticOut } from '../operations/diagnostics';
import type { ConfigOut } from '../operations-config';
import SettingsPage from './SettingsPage.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
beforeEach(() => {
  mocks.confirm.mockReset();
});

const CONFIG: ConfigOut = { ...STARTING_CONFIG, production_open: true };
const NOT_APPROVED = { code: 'representation_not_approved', message: 'ERPlora still has to approve your signed authorisation to file for you' };
const NOT_ACTIVE = { code: 'hub_not_active', message: 'your ERPlora account has a pending payment or is suspended' };
const GATEWAY = { code: 'gateway_unavailable', message: "ERPlora's sending gateway is not configured on this server" };
const DIAGNOSTIC: DiagnosticOut = {
  ran_at: '2026-10-14T10:00:00Z',
  environment: 'testing',
  route: 'erplora',
  issuer_ready: true,
  route_ready: true,
  gateway_configured: false,
  gateway_ready: null,
  gateway_detail: '',
  can_send: false,
  reasons: [{ code: 'gateway_unavailable', message: "ERPlora's sending gateway is not configured on this server" }],
};

async function setup(config: Partial<ConfigOut> = {}, options: MountOptions = {}) {
  const m = await mountVerifactu(SettingsPage, { path: '/verifactu/settings', ...options });
  await m.live();
  await m.result('verifactu.config.get', { ...CONFIG, ...config });
  await m.result('verifactu.diagnostic.last', { result: null });
  return m;
}

afterEach(outOfTheApp);

describe('SettingsPage', () => {
  it('says who files and in which environment', async () => {
    const s = await setup();
    expect(s.find('verifactu-settings-route-hint').text()).toContain('ERPlora files your test records with its seal');
    expect(s.find('verifactu-settings-environment').text()).toContain('Testing (AEAT test)');
    expect(s.find('verifactu-settings-go-live').exists()).toBe(true);
    expect(s.wrapper.find('ion-toggle').exists()).toBe(false);
    expect(s.find('verifactu-settings-declaration-card').exists()).toBe(true);
    expect(s.wrapper.text(), 'what the declaration is, the help says').not.toContain('The declaration ERPlora signs');
  });

  it('with the own route it says the certificate is the one uploaded in Configuration', async () => {
    const s = await setup({ route: 'own' });
    expect(s.find('verifactu-settings-route-hint').text()).toContain('uploaded in Configuration → My certificate');
  });

  it('a refused «Go live» says why', async () => {
    const s = await setup();
    mocks.confirm.mockResolvedValue(true);
    s.answer(409, { error: { code: 'verifactu.representation_not_approved', message: 'ERPlora still has to approve it.' } });
    await click(s.find('verifactu-settings-go-live').element);
    expect(s.find('verifactu-settings-error').text()).toBe('ERPlora still has to approve it.');
  });

  it('«Go live» asks first and goes live', async () => {
    const s = await setup();
    mocks.confirm.mockResolvedValue(true);
    s.answer(200, { ...CONFIG, environment: 'production' });
    await click(s.find('verifactu-settings-go-live').element);
    expect(mocks.confirm.mock.calls[0][0].title).toBe('Send your invoices to the AEAT for real?');
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/verifactu/config/go_live', query: {}, body: {} }]);
    expect(toastSuccess).toHaveBeenCalledWith('Your business is live: records now go to the real AEAT.');
  });

  it('while the server keeps going live closed, it says so once, among what keeps it from going live', async () => {
    const closed = { code: 'production_closed', message: 'ERPlora has not opened real filing with the AEAT on this server yet' };
    const s = await setup({ production_open: false, live_blockers: [closed] });
    const blockers = s.find('verifactu-settings-live-blockers').text();
    expect(blockers).toContain('ERPlora has not opened real filing with the AEAT on this server yet');
    expect(s.find('verifactu-settings-closed').exists()).toBe(false);
    expect((s.find('verifactu-settings-go-live').element as unknown as { disabled: boolean }).disabled).toBe(true);
  });

  it('in testing it says what keeps it from going live, and «Go live» stays off', async () => {
    const s = await setup({
      live_blockers: [NOT_APPROVED, NOT_ACTIVE],
    });
    const blockers = s.find('verifactu-settings-live-blockers').text();
    expect(blockers).toContain('It cannot go live yet:');
    expect(blockers).toContain('ERPlora still has to approve your signed authorisation');
    expect(blockers).toContain('your ERPlora account has a pending payment or is suspended');
    expect((s.find('verifactu-settings-go-live').element as unknown as { disabled: boolean }).disabled).toBe(true);
    const ready = await setup();
    expect(ready.find('verifactu-settings-live-blockers').exists()).toBe(false);
  });

  it('in production it says when new sales are refused and why records wait, without going back to testing', async () => {
    const s = await setup({ environment: 'production', can_go_back: false, route_ready: false, issue_blocker: NOT_APPROVED, reasons: [GATEWAY] });
    const refused = s.find('verifactu-settings-issue-blocked').text();
    expect(refused).toContain('New sales and invoices are refused until this is fixed:');
    expect(refused).toContain('ERPlora still has to approve your signed authorisation');
    const waiting = s.find('verifactu-settings-waiting').text();
    expect(waiting).toContain('Records are waiting:');
    expect(waiting).toContain("ERPlora's sending gateway is not configured on this server");
    expect(s.find('verifactu-settings-environment').text()).toContain('Production');
    const sending = await setup({ environment: 'production', can_go_back: false });
    expect(sending.find('verifactu-settings-waiting').exists()).toBe(false);
    expect(sending.find('verifactu-settings-issue-blocked').exists()).toBe(false);
  });

  // The theme's reset takes the bullet off every list: each notice that lists reasons is a running text (`ep-prose`),
  // or its reasons read as loose lines with no telling where one ends and the next begins.
  it('lists the reasons of each of its notices with a bullet per reason', async () => {
    const testing = await setup({ live_blockers: [NOT_APPROVED, NOT_ACTIVE] });
    testing.answer(200, DIAGNOSTIC);
    await click(testing.find('verifactu-settings-test').element);
    const live = await setup({ environment: 'production', can_go_back: false, issue_blocker: NOT_APPROVED, reasons: [GATEWAY, NOT_ACTIVE] });
    const notices = [
      [testing, 'verifactu-settings-live-blockers', 2],
      [testing, 'verifactu-settings-result-reasons', 1],
      [live, 'verifactu-settings-issue-blocked', 1],
      [live, 'verifactu-settings-waiting', 2],
    ] as const;
    for (const [s, testid, reasons] of notices) {
      const notice = s.find(testid);
      expect(notice.exists(), testid).toBe(true);
      expect(notice.classes(), testid).toContain('ep-prose');
      expect(notice.findAll('ul > li'), testid).toHaveLength(reasons);
    }
  });

  it('in production it goes back to testing until the first production record, then never', async () => {
    const live = await setup({ environment: 'production', production_since: '2026-10-14T10:00:00Z' });
    expect(live.find('verifactu-settings-back').exists()).toBe(true);
    const sealed = await setup({ environment: 'production', can_go_back: false });
    expect(sealed.find('verifactu-settings-back').exists()).toBe(false);
    expect(sealed.find('verifactu-settings-one-way').text()).toContain('cannot go back to testing');
  });

  it('«Test the connection» says what is missing, presenting nothing', async () => {
    const s = await setup();
    s.answer(200, DIAGNOSTIC);
    await click(s.find('verifactu-settings-test').element);
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/verifactu/diagnostics/run', query: {}, body: {} }]);
    expect(s.find('verifactu-settings-result').text()).toContain('It cannot send yet:');
    expect(s.find('verifactu-settings-result').text()).toContain("ERPlora's sending gateway is not configured on this server");
    expect(s.find('verifactu-settings-result').text()).not.toContain("Producer's details");
  });

  it('each line of the test result reads as a sentence, in Spanish and in English', async () => {
    const cases = [
      ['es', { gateway_configured: true, gateway_ready: false, issuer_ready: true, route_ready: true }, { 'Pasarela de ERPlora': 'no lista', Emisor: 'listo', Vía: 'lista' }],
      ['es', { gateway_configured: true, gateway_ready: true, issuer_ready: false, route_ready: false }, { 'Pasarela de ERPlora': 'lista', Emisor: 'no listo', Vía: 'no lista' }],
      ['es', { gateway_configured: true, gateway_ready: null }, { 'Pasarela de ERPlora': 'sin comprobar' }],
      ['es', { gateway_configured: false, gateway_ready: null }, { 'Pasarela de ERPlora': 'no configurada en este servidor' }],
      ['en', { gateway_configured: true, gateway_ready: false, issuer_ready: true, route_ready: false }, { "ERPlora's gateway": 'not ready', Issuer: 'ready', Route: 'not ready' }],
      ['en', { gateway_configured: true, gateway_ready: null }, { "ERPlora's gateway": 'not checked' }],
    ] as const;
    for (const [locale, diagnostic, expected] of cases) {
      const s = await setup({}, { locale });
      await s.result('verifactu.diagnostic.last', { result: { ...DIAGNOSTIC, ...diagnostic } });
      const lines = s.find('verifactu-settings-result').find('dl');
      const values = lines.findAll('dd').map((value) => value.text());
      const shown = Object.fromEntries(lines.findAll('dt').map((label, index) => [label.text(), values[index]]));
      expect(shown, `${locale} ${JSON.stringify(diagnostic)}`).toMatchObject(expected);
    }
  });

  it('«Create test invoice» creates it in testing and says where its record is', async () => {
    const s = await setup();
    s.answer(200, { invoice_id: 'i1', number: 'TICKET-2026-000009', record: { id: 'r1' } });
    await click(s.find('verifactu-settings-test-invoice').element);
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/verifactu/test_invoice', query: {}, body: {} }]);
    expect(toastSuccess).toHaveBeenCalledWith('Test invoice TICKET-2026-000009 created: its record is in Records.');
    const live = await setup({ environment: 'production' });
    expect(live.find('verifactu-settings-test-invoice').exists()).toBe(false);
  });

  it('the responsible declaration and the identifying data of this system', async () => {
    const s = await setup();
    const read = s.find('verifactu-settings-declaration');
    expect([read.attributes('href'), read.attributes('target')]).toEqual([CONFIG.declaration_url, '_blank']);
    const identity = s.find('verifactu-settings-identity').text();
    for (const text of ['ERPLORA CLOUD SL', 'B27593136', 'ERPlora Hub', 'EC', '2.0', 'v2']) expect(identity).toContain(text);
    // IndicadorMultiplesOT is always «S» (ERPlora serves many taxpayers): nothing is pending from the account.
    expect(identity).toMatch(/Serves several taxpayers\s*IndicadorMultiplesOT\s*S/);
    expect(identity).toMatch(/Invoicing system version\s*Version\s*2\.0/);
    // The installation is a long code without spaces: drawn as the record's fingerprint, it wraps.
    const codes = s.find('verifactu-settings-identity').findAll('dd.verifactu-settings__hash').map((dd) => dd.text());
    expect(codes).toEqual([CONFIG.producer.installation]);
    expect(s.find('verifactu-settings-pending-indicator').exists()).toBe(false);
  });

  it('in the installed app, «Read the signed declaration» opens it in the system browser', async () => {
    const invoke = insideTheInstalledApp();
    const s = await setup();
    expectTapOpensInTheSystemBrowser(s.find('verifactu-settings-declaration').element, invoke, CONFIG.declaration_url);
  });

  // VeriFactu is only for Spain; outside it nothing that would lead to the AEAT is offered, with that one reason in
  // sight.
  const OUTSIDE_SPAIN = { code: 'outside_spain', message: 'this business is not in Spain: VeriFactu is only for businesses in Spain, so nothing is sent to the AEAT' };
  const disabled = (s: Awaited<ReturnType<typeof setup>>, hook: string) =>
    (s.find(`verifactu-settings-${hook}`).element as unknown as { disabled: boolean }).disabled;

  it('outside Spain it says VeriFactu is only for Spain and offers nothing that leads to the AEAT', async () => {
    const s = await setup({ live_blockers: [OUTSIDE_SPAIN], reasons: [OUTSIDE_SPAIN] });
    expect(s.find('verifactu-settings-outside-spain').text()).toBe('VeriFactu is only for businesses in Spain.');
    for (const hook of ['go-live', 'test', 'test-invoice']) expect(disabled(s, hook), hook).toBe(true);
    // That one reason: not repeated in the list of what keeps it from going live.
    expect(s.find('verifactu-settings-live-blockers').exists()).toBe(false);
  });

  it('outside Spain, in production, the waiting records give no other reason than that one', async () => {
    const s = await setup({ environment: 'production', reasons: [OUTSIDE_SPAIN], live_blockers: [OUTSIDE_SPAIN] });
    expect(s.find('verifactu-settings-outside-spain').exists()).toBe(true);
    expect(s.find('verifactu-settings-waiting').exists()).toBe(false);
  });

  it('outside Spain it says so in Spanish', async () => {
    const s = await setup({ live_blockers: [OUTSIDE_SPAIN] }, { locale: 'es' });
    expect(s.find('verifactu-settings-outside-spain').text()).toBe('VeriFactu solo es para negocios de España.');
  });

  it('in Spain the live test is offered, with no word of it', async () => {
    const s = await setup();
    expect(s.find('verifactu-settings-outside-spain').exists()).toBe(false);
    for (const hook of ['test', 'test-invoice']) expect(disabled(s, hook), hook).toBe(false);
  });

  it('who does not configure VeriFactu tests the connection and nothing else', async () => {
    const s = await setup({}, { session: EMPLOYEE });
    expect(s.find('verifactu-settings-test').exists()).toBe(true);
    for (const hook of ['go-live', 'test-invoice']) expect(s.find(`verifactu-settings-${hook}`).exists(), hook).toBe(false);
  });

  it('who may not send only reads', async () => {
    const s = await setup({}, { session: ACCOUNTANT });
    for (const hook of ['go-live', 'test', 'test-invoice']) expect(s.find(`verifactu-settings-${hook}`).exists(), hook).toBe(false);
  });

  it('without the ERPlora route it shows only the certificate and the environment', async () => {
    const s = await setup({ ...CONFIG_WITHOUT_ERPLORA_ROUTE, production_open: true });
    expect(s.find('verifactu-settings-route-hint').exists()).toBe(false);
    expect(s.find('verifactu-settings-certificate').text()).toContain('No certificate uploaded');
    expect(s.find('verifactu-settings-certificate').text()).toContain('Upload your certificate');
    expect(s.find('verifactu-settings-environment').text()).toContain('Testing (AEAT test)');
    expect(s.find('verifactu-settings-sending-card').text()).not.toContain('ERPlora');
  });

  it('explains the certificate needed to go live without a technical error, an alarm about testing or a link of its own', async () => {
    const required = { code: 'own_certificate_required', message: 'ERPlora does not file on behalf of businesses for now: use your own certificate' };
    const s = await setup({ ...CONFIG_WITHOUT_ERPLORA_ROUTE, production_open: true, live_blockers: [NOT_APPROVED, required] });
    const notice = s.find('verifactu-settings-certificate-required');
    expect(notice.text()).toContain('You can keep testing. To go live, upload your business certificate.');
    expect(notice.find('a').exists()).toBe(false);
    expect(notice.text()).not.toContain('ERPlora');
    expect(s.find('verifactu-settings-live-blockers').exists()).toBe(false);
    expect(disabled(s, 'go-live')).toBe(true);
  });

  it('enables going live with a valid certificate when nothing else blocks it, choosing nothing first', async () => {
    const starting = {
      ...CONFIG_WITHOUT_ERPLORA_ROUTE,
      route: 'own' as const,
      production_open: true,
      own_certificate: LOADED_CERTIFICATE,
      route_ready_for_production: true,
    };
    const s = await setup(starting);
    expect(s.find('verifactu-settings-certificate').text()).toContain('Valid');
    expect(s.find('verifactu-settings-certificate-required').exists()).toBe(false);
    expect(disabled(s, 'go-live')).toBe(false);
    const testButton = s.wrapper.findAllComponents(IonButton).find((button) => button.attributes('data-testid') === 'verifactu-settings-test');
    expect(testButton?.props('fill')).toBe('outline');

    mocks.confirm.mockResolvedValue(true);
    s.answer(200, { ...starting, environment: 'production' });
    await click(s.find('verifactu-settings-go-live').element);
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/verifactu/config/go_live', query: {}, body: {} }]);
  });

  it('omits the diagnostic route when the closed ERPlora route still carries testing records', async () => {
    const s = await setup(CONFIG_WITHOUT_ERPLORA_ROUTE);
    await s.result('verifactu.diagnostic.last', { result: { ...DIAGNOSTIC, reasons: [NOT_APPROVED] } });
    const result = s.find('verifactu-settings-result').text();
    expect(result).not.toContain('Filed through');
    expect(result).not.toContain('My certificate');
    expect(result).not.toContain('ERPlora files for you');
    expect(result).not.toMatch(/authorisation|representation/i);
  });

  it('shows the own certificate in the diagnostic when it really carries the records', async () => {
    const s = await setup(CONFIG_WITHOUT_ERPLORA_ROUTE);
    await s.result('verifactu.diagnostic.last', { result: { ...DIAGNOSTIC, route: 'own' } });
    const result = s.find('verifactu-settings-result').text();
    expect(result).toContain('Filed through');
    expect(result).toContain('My certificate');
  });

  it('keeps both diagnostic route labels when ERPlora is available', async () => {
    for (const [route, label] of [['erplora', 'ERPlora files for you'], ['own', 'My certificate']] as const) {
      const s = await setup();
      await s.result('verifactu.diagnostic.last', { result: { ...DIAGNOSTIC, route } });
      const result = s.find('verifactu-settings-result').text();
      expect(result).toContain('Filed through');
      expect(result).toContain(label);
    }
  });

  it('speaks Spanish when only the own certificate can go live', async () => {
    const required = { code: 'own_certificate_required', message: 'technical server wording' };
    const s = await setup({ ...CONFIG_WITHOUT_ERPLORA_ROUTE, production_open: true, live_blockers: [required] }, { locale: 'es' });
    expect(s.find('verifactu-settings-certificate').text()).toContain('Sin certificado');
    expect(s.find('verifactu-settings-certificate-required').text()).toContain('Puedes seguir probando. Para pasar a producción, sube el certificado de tu negocio.');
    const uploads = s.find('verifactu-settings-sending-card').findAll('a').filter((link) => link.text() === 'Sube tu certificado');
    expect(uploads).toHaveLength(1);
    expect(s.find('verifactu-settings-sending-card').text()).not.toContain('ERPlora');
  });

  it('does not bring the authorisation back in production notices', async () => {
    const s = await setup({
      ...CONFIG_WITHOUT_ERPLORA_ROUTE,
      environment: 'production',
      issue_blocker: NOT_APPROVED,
      reasons: [NOT_APPROVED],
    });
    expect(s.find('verifactu-settings-issue-blocked').exists()).toBe(false);
    expect(s.find('verifactu-settings-waiting').exists()).toBe(false);
    expect(s.find('verifactu-settings-sending-card').text()).not.toMatch(/authorisation|representation/i);
  });
});
