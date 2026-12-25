// SERVICE-F18 «Regalar sesiones, alargar la caducidad o corregir el saldo»: «Adjust this voucher» adds
// or removes sessions (only with a limit; removing up to what is left) and/or extends the expiry (only
// when it expires; up to 366 days), with a required Reason and the preview of what is left after.
// Adjust sends `service.grant.adjust` with signed sessions and closes; a refusal stays in the dialog.
import { describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { itTellsTheCorrectedFieldApart } from '../../../../base/frontend/__tests__/same-words-refusal';
import { click, ionValue, mountOpen, settle } from '../__tests__/mount-service';
import { grant } from '../__tests__/grant';
import GrantAdjustModal from './GrantAdjustModal.vue';

const KEY = expect.stringMatching(/^voucher-adjustment-[0-9a-f-]{36}$/);
type Control = HTMLElement & { label?: string; disabled?: boolean; helperText?: string; value?: unknown };

async function setup(over = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountOpen(GrantAdjustModal, { props: { open: false, grant: grant(over) }, locale });
  return { ...m, el: (id: string) => m.inDoc(id) as Control };
}

describe('GrantAdjustModal', () => {
  it('offers to add or remove sessions and to extend the expiry, with what is left now', async () => {
    const s = await setup();
    expect(s.inDoc('service-grant-adjust')?.getAttribute('aria-label')).toBe('Adjust this voucher');
    expect(s.el('service-grant-adjust-message')?.textContent).toContain('Give customer Lucía Pérez extra sessions');
    expect([s.el('service-grant-adjust-uses').label, s.el('service-grant-adjust-uses').helperText]).toEqual([
      'Sessions to add',
      '3 left now. Up to 100.',
    ]);
    expect([s.el('service-grant-adjust-days').label, s.el('service-grant-adjust-days').helperText]).toEqual([
      'Days to extend',
      'Expires Mar 30, 2027 now. Up to 366.',
    ]);
    expect(await markedOnPress(s.el('service-grant-adjust-submit'))).toEqual(['uses_delta', 'reason']);
  });

  it('gives sessions and days with a reason, previewing the balance after', async () => {
    const s = await setup();
    s.answer(200, grant({ remaining: 5 }));
    await ionValue(s.el('service-grant-adjust-uses'), '2', 'ionInput');
    await ionValue(s.el('service-grant-adjust-days'), '30', 'ionInput');
    await ionValue(s.el('service-grant-adjust-reason'), 'closed in August', 'ionInput');
    expect(s.el('service-grant-adjust-preview')?.textContent).toContain('After the adjustment: 5 sessions left · expires Apr 29, 2027');
    await click(s.el('service-grant-adjust-submit'));
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/service/grants/adjust',
        query: {},
        body: { id: 'g1', uses_delta: 2, days_delta: 30, reason: 'closed in August', attempt_key: KEY },
      },
    ]);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('sessions or days typed with a comma («1,5») are sent as typed, for the server to refuse under them, never a button off without a word', async () => {
    const s = await setup();
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { uses_delta: 'Enter a whole number.' } } });
    await ionValue(s.el('service-grant-adjust-uses'), '1,5', 'ionInput');
    await ionValue(s.el('service-grant-adjust-days'), '2,5', 'ionInput');
    await ionValue(s.el('service-grant-adjust-reason'), 'typo', 'ionInput');
    await click(s.el('service-grant-adjust-submit'));
    expect(s.sent().at(-1)?.body).toEqual({ id: 'g1', uses_delta: '1,5', days_delta: '2,5', reason: 'typo', attempt_key: KEY });
  });

  it('removes sessions as a negative delta, up to what is left', async () => {
    const s = await setup();
    await ionValue(s.el('service-grant-adjust-direction'), 'remove', 'ionChange');
    expect([s.el('service-grant-adjust-uses').label, s.el('service-grant-adjust-uses').helperText]).toEqual([
      'Sessions to remove',
      '3 left now. You can remove up to 3.',
    ]);
    s.answer(200, grant({ remaining: 2 }));
    await ionValue(s.el('service-grant-adjust-uses'), '1', 'ionInput');
    await ionValue(s.el('service-grant-adjust-reason'), 'typo', 'ionInput');
    await click(s.el('service-grant-adjust-submit'));
    expect(s.sent()[0].body).toEqual({ id: 'g1', uses_delta: -1, days_delta: 0, reason: 'typo', attempt_key: KEY });
  });

  // hub#3976: «Tras el ajuste: quedan -4 sesiones» was a balance no voucher can have.
  it.each([
    { locale: 'en' as const, refusal: 'You cannot take away more sessions than the customer has left.' },
    { locale: 'es' as const, refusal: 'No puedes quitar más sesiones de las que le quedan al cliente.' },
  ])('taking away more than is left previews no balance, and Adjust lets the server say why ($locale)', async ({ locale, refusal }) => {
    const s = await setup({ max_uses: 5, used: 0, remaining: 5 }, locale);
    await ionValue(s.el('service-grant-adjust-direction'), 'remove', 'ionChange');
    await ionValue(s.el('service-grant-adjust-uses'), '9', 'ionInput');
    await ionValue(s.el('service-grant-adjust-reason'), 'typo', 'ionInput');
    expect(s.el('service-grant-adjust-preview')).toBeNull();
    s.answer(409, { error: { code: 'service.grant_adjust_below_used', message: refusal } });
    await click(s.el('service-grant-adjust-submit'));
    expect(s.sent().at(-1)?.body).toEqual({ id: 'g1', uses_delta: -9, days_delta: 0, reason: 'typo', attempt_key: KEY });
    expect(s.inDoc('service-grant-adjust-error')?.textContent).toContain(refusal);
  });

  it('taking away exactly what is left previews none left', async () => {
    const s = await setup({ max_uses: 5, used: 0, remaining: 5 });
    await ionValue(s.el('service-grant-adjust-direction'), 'remove', 'ionChange');
    await ionValue(s.el('service-grant-adjust-uses'), '5', 'ionInput');
    expect(s.el('service-grant-adjust-preview')?.textContent).toContain('After the adjustment: 0 sessions left');
  });

  it('an unlimited voucher only extends its expiry; one that never expires only moves sessions', async () => {
    const unlimited = await setup({ max_uses: null, remaining: null });
    expect([unlimited.el('service-grant-adjust-uses'), unlimited.el('service-grant-adjust-direction')]).toEqual([null, null]);
    expect(unlimited.el('service-grant-adjust-days')).not.toBeNull();
    const forever = await setup({ expires_at: null });
    expect(forever.el('service-grant-adjust-days')).toBeNull();
  });

  // hub#1147: what is left after the adjustment says one session in the singular and several in the plural.
  it.each([
    { locale: 'en' as const, add: '0', said: 'After the adjustment: 1 session left' },
    { locale: 'en' as const, add: '2', said: 'After the adjustment: 3 sessions left' },
    { locale: 'es' as const, add: '0', said: 'Tras el ajuste: queda 1 sesión' },
    { locale: 'es' as const, add: '2', said: 'Tras el ajuste: quedan 3 sesiones' },
  ])('adding $add to a voucher with one left ($locale): «$said»', async ({ locale, add, said }) => {
    const s = await setup({ remaining: 1 }, locale);
    await ionValue(s.el('service-grant-adjust-uses'), add, 'ionInput');
    expect(s.el('service-grant-adjust-preview')?.textContent).toContain(said);
  });

  it.each([
    { remaining: 1, add: 'Queda 1. Hasta 100.', remove: 'Queda 1. Puedes quitar hasta 1.' },
    { remaining: 3, add: 'Quedan 3. Hasta 100.', remove: 'Quedan 3. Puedes quitar hasta 3.' },
  ])('says what is left now in the singular or the plural (es): «$add»', async ({ remaining, add, remove }) => {
    const s = await setup({ remaining }, 'es');
    expect(s.el('service-grant-adjust-uses').helperText).toBe(add);
    await ionValue(s.el('service-grant-adjust-direction'), 'remove', 'ionChange');
    expect(s.el('service-grant-adjust-uses').helperText).toBe(remove);
  });

  it('a refusal stays in the dialog until something is corrected', async () => {
    const s = await setup();
    s.answer(409, { error: { code: 'service.grant_adjust_below_used', message: 'You cannot take away more sessions than the customer has left.' } });
    await ionValue(s.el('service-grant-adjust-uses'), '1', 'ionInput');
    await ionValue(s.el('service-grant-adjust-reason'), 'x', 'ionInput');
    await click(s.el('service-grant-adjust-submit'));
    expect(s.inDoc('service-grant-adjust-error')?.textContent).toContain('You cannot take away more sessions than the customer has left.');
    s.el('service-grant-adjust-uses').dispatchEvent(new Event('input', { bubbles: true }));
    await settle();
    expect(s.inDoc('service-grant-adjust-error')).toBeNull();
    await click(s.el('service-grant-adjust-submit'));
    expect(s.inDoc('service-grant-adjust-error')?.textContent).toContain('You cannot take away more sessions than the customer has left.');
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, 'es');
    expect(s.inDoc('service-grant-adjust')?.getAttribute('aria-label')).toBe('Ajustar este bono');
    expect(s.el('service-grant-adjust-uses').label).toBe('Sesiones que se añaden');
  });
});

describe('GrantAdjustModal: fields refused with the same words (hub#888)', () => {
  // The sessions, the days and the Reason each paint a refusal under their own key.
  const FIELD_OF: Record<string, string> = { uses_delta: 'uses', days_delta: 'days' };
  itTellsTheCorrectedFieldApart(['uses_delta', 'days_delta', 'reason'], async (locale, refusal) => {
    const s = await setup({}, locale);
    await ionValue(s.el('service-grant-adjust-uses'), '2', 'ionInput');
    await ionValue(s.el('service-grant-adjust-days'), '30', 'ionInput');
    await ionValue(s.el('service-grant-adjust-reason'), 'closed in August', 'ionInput');
    s.answer(422, refusal);
    return { field: (key) => s.el(`service-grant-adjust-${FIELD_OF[key] ?? key}`), send: () => click(s.el('service-grant-adjust-submit')), settle };
  });
});

describe('GrantAdjustModal: Android Back with unsaved changes (hub#1020, BASE-F05)', () => {
  it('as opened closes; a change asks; restored as opened closes again', async () => {
    const s = await setup();
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('service-grant-adjust'),
      change: () => ionValue(s.el('service-grant-adjust-reason'), 'Gift', 'ionInput'),
      restore: () => ionValue(s.el('service-grant-adjust-reason'), '', 'ionInput'),
    });
  });
});

describe('GrantAdjustModal: an answer lost on its way', () => {
  it('says the adjustment could not be confirmed, and Adjust again is the same attempt', async () => {
    // hub#4538: one session given, the answer never came, and pressing Adjust again gave another one.
    const s = await setup();
    s.answerBy({ '/api/service/grants/adjust': () => Promise.reject(new TypeError('Failed to fetch')) });
    await ionValue(s.el('service-grant-adjust-uses'), '1', 'ionInput');
    await ionValue(s.el('service-grant-adjust-reason'), 'courtesy', 'ionInput');
    await click(s.el('service-grant-adjust-submit'));
    await settle();
    expect(s.el('service-grant-adjust-error')?.textContent?.trim()).toBe(
      'We couldn’t confirm whether the voucher was adjusted. Adjusting again won’t adjust it twice.',
    );
    s.answer(200, grant({ remaining: 4 }));
    await click(s.el('service-grant-adjust-submit'));
    await settle();
    const [lost, again] = s.sent().map((call) => (call.body as { attempt_key: string }).attempt_key);
    expect(again).toBe(lost);
    expect(s.wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
  });

  it('opened again, it is another attempt', async () => {
    const s = await setup();
    s.answerBy({ '/api/service/grants/adjust': () => Promise.reject(new TypeError('Failed to fetch')) });
    const adjust = async () => {
      await ionValue(s.el('service-grant-adjust-uses'), '1', 'ionInput');
      await ionValue(s.el('service-grant-adjust-reason'), 'courtesy', 'ionInput');
      await click(s.el('service-grant-adjust-submit'));
      await settle();
    };
    await adjust();
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await settle();
    expect(s.el('service-grant-adjust-error')).toBeNull();
    await adjust();
    const [lost, reopened] = s.sent().map((call) => (call.body as { attempt_key: string }).attempt_key);
    expect(reopened).not.toBe(lost);
  });
});
