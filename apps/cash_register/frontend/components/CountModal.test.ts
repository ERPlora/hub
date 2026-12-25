// «Cash count · S-…» (CASH_REGISTER-F06): «Count type» («Closing» first, or «Opening»), «Notes», one box
// per note under «Bills» and per coin under «Coins» of the business's currency (labelled as money), and
// «Total counted» adding up as it is typed; without a table for the currency, the total typed by hand.
// «Register count» sends only the boxes counted (the server adds them up) and says «Count recorded ·
// total counted …»; a closing count tells the page, which opens the close with it.
import { toastSuccess } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { click, ionValue, mountCash, settle } from '../__tests__/mount-cash-register';
import { itReadsAmountsAsTheHub } from '../__tests__/money-field';
import { plain } from '../lib/money';
import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import CountModal from './CountModal.vue';

const prop = (el: Element | null, name: string): unknown => (el as unknown as Record<string, unknown>)[name];
const SESSION = { id: 's1', number: 'S-261014-0001' };
const COUNT_KEY = expect.stringMatching(/^cash-count-[0-9a-f-]{36}$/);
const CURRENCY = 'cash_register.currency.get';
const EUR = {
  currency: 'EUR',
  decimals: 2,
  bills: ['500', '200', '100', '50', '20', '10', '5'],
  coins: ['2', '1', '0.50', '0.20', '0.10', '0.05', '0.02', '0.01'],
};

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountCash(CountModal, { props: { open: true, session: SESSION }, locale });
  await m.live();
  const submit = () => click(m.inDoc('cash-register-count-submit'));
  const box = (face: string) => m.inDoc(`cash-register-count-denom-${face}`);
  return { ...m, submit, box };
}

describe('CountModal', () => {
  it('waits for the currency, then paints a box per note and coin, labelled as money', async () => {
    const s = await setup('es');
    expect(s.inDoc('cash-register-count')?.getAttribute('aria-label')).toBe('Arqueo de caja · S-261014-0001');
    expect(s.inDoc('cash-register-count-loading')).not.toBeNull();
    await s.result(CURRENCY, EUR);
    expect(prop(s.inDoc('cash-register-count-type'), 'value')).toBe('closing');
    // A whole note or coin without decimals, as the old count printed it («500 €», not «500,00 €»).
    expect(plain(String(prop(s.box('50'), 'label')))).toBe('50 €');
    expect(plain(String(prop(s.box('0.05'), 'label')))).toBe('0,05 €');
    expect(s.inDoc('cash-register-count-bills')?.querySelectorAll('ion-input')).toHaveLength(7);
    expect(s.inDoc('cash-register-count-coins')?.querySelectorAll('ion-input')).toHaveLength(8);
  });

  it('a refused field it does not mark is said on top, with no promise of marks (hub#833)', async () => {
    const s = await setup();
    await s.result(CURRENCY, EUR);
    await ionValue(s.box('50'), '2', 'ionInput');
    s.answer(422, { error: { code: 'invalid_payload', message: 'Check the highlighted details.', fields: { denominations: 'Refused count.' } } });
    await s.submit();
    const error = s.inDoc('cash-register-count-error');
    expect(error?.textContent).toContain('Refused count.');
    expect(error?.textContent).not.toContain('Check the highlighted details.');
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
  });

  it('adds the total up as it is typed and sends only the boxes counted', async () => {
    const s = await setup();
    await s.result(CURRENCY, EUR);
    await ionValue(s.box('50'), '2', 'ionInput');
    await ionValue(s.box('0.05'), '3', 'ionInput');
    await ionValue(s.box('10'), '', 'ionInput');
    expect(plain(s.inDoc('cash-register-count-total')?.textContent ?? '')).toContain('€100.15');
    await ionValue(s.inDoc('cash-register-count-notes'), ' evening ', 'ionInput');
    s.answer(201, { id: 'c1', type: 'closing', total: 10015 });
    await s.submit();
    expect(s.sent()).toEqual([
      {
        method: 'POST',
        path: '/api/cash_register/counts',
        query: {},
        body: { session_id: 's1', type: 'closing', denominations: { bills: { '50': 2 }, coins: { '0.05': 3 } }, notes: 'evening', attempt_key: COUNT_KEY },
      },
    ]);
    expect(plain(vi.mocked(toastSuccess).mock.calls[0][0])).toBe('Count recorded · total counted €100.15');
    expect(s.wrapper.emitted('counted')).toEqual([[{ type: 'closing', total: 10015 }]]);
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('a box with pieces that are no whole number («1,5», «1.5») says so under it and the count is not sent, never counted as 0 or 1', async () => {
    const s = await setup('es');
    await s.result(CURRENCY, EUR);
    await ionValue(s.box('50'), '2', 'ionInput');
    for (const typed of ['1,5', '1.5']) {
      await ionValue(s.box('20'), typed, 'ionInput');
      await s.submit();
      expect(s.sent()).toEqual([]);
      expect(prop(s.box('20'), 'errorText')).toBe('Escribe un número entero de piezas.');
    }
    await ionValue(s.box('20'), '1', 'ionInput');
    expect(prop(s.box('20'), 'errorText') || undefined).toBeUndefined();
    s.answer(201, { id: 'c1', type: 'closing', total: 12000 });
    await s.submit();
    expect(s.sent().at(-1)?.body).toMatchObject({ denominations: { bills: { '50': 2, '20': 1 } } });
  });

  it('with nothing counted it sends nothing and says so under the boxes, until a box is counted (hub#2572)', async () => {
    const s = await setup('es');
    await s.result(CURRENCY, EUR);
    expect(prop(s.inDoc('cash-register-count-submit'), 'disabled')).toBe(false);
    expect(s.inDoc('cash-register-count-nothing')).toBeNull();
    await ionValue(s.box('50'), '0', 'ionInput');
    await s.submit();
    expect(s.sent()).toEqual([]);
    expect(s.inDoc('cash-register-count-nothing')?.textContent).toContain('Cuenta el cajón: indica los billetes y monedas o el total.');
    expect(vi.mocked(toastSuccess)).not.toHaveBeenCalled();
    expect(s.wrapper.emitted('counted')).toBeUndefined();
    expect(s.wrapper.emitted('update:open')).toBeUndefined();
    await ionValue(s.box('0.50'), '1', 'ionInput');
    expect(s.inDoc('cash-register-count-nothing')).toBeNull();
  });

  it('brings that notice into view: on a phone it is below the boxes, past the bottom of the window', async () => {
    const s = await setup();
    await s.result(CURRENCY, EUR);
    const scrolled = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    try {
      await s.submit();
      await settle();
      const notice = s.inDoc('cash-register-count-nothing');
      expect(notice).not.toBeNull();
      expect(scrolled.mock.contexts).toContain(notice);
    } finally {
      scrolled.mockRestore();
    }
  });

  it('an opening count is sent as such', async () => {
    const s = await setup();
    await s.result(CURRENCY, EUR);
    await ionValue(s.inDoc('cash-register-count-type'), 'opening');
    await ionValue(s.box('100'), '1', 'ionInput');
    s.answer(201, { id: 'c1', type: 'opening', total: 10000 });
    await s.submit();
    expect((s.sent()[0].body as { type: string }).type).toBe('opening');
    expect(s.wrapper.emitted('counted')).toEqual([[{ type: 'opening', total: 10000 }]]);
  });

  it('without a table for the currency it asks the total, and only a readable one is sent', async () => {
    const s = await setup();
    await s.result(CURRENCY, { currency: 'ARS', decimals: 2, bills: [], coins: [] });
    expect(s.inDoc('cash-register-count-no-breakdown')?.textContent).toContain('There is no breakdown of notes and coins for ARS');
    expect(await markedOnPress(s.inDoc('cash-register-count-submit'))).toEqual(['total']);
    // The platform's money field (hub#1160): «1.250» says its two readings once the person leaves it.
    await ionValue(s.inDoc('cash-register-count-total-input'), '1.250', 'ionInput');
    s.inDoc('cash-register-count-total-input')?.dispatchEvent(new CustomEvent('ionBlur'));
    await settle();
    expect(prop(s.inDoc('cash-register-count-total-input'), 'errorText')).toContain('can be read in two ways');
    expect(await markedOnPress(s.inDoc('cash-register-count-submit'))).toEqual(['total']);
    await ionValue(s.inDoc('cash-register-count-total-input'), '1250,40', 'ionInput');
    s.answer(201, { id: 'c1', type: 'closing', total: 125040 });
    await s.submit();
    expect(s.sent()[0].body).toEqual({ session_id: 's1', type: 'closing', total: 125040, notes: '', attempt_key: COUNT_KEY });
  });

  it('a currency without cents counts and labels in whole yen', async () => {
    const s = await setup();
    await s.result(CURRENCY, { currency: 'JPY', decimals: 0, bills: ['10000', '5000', '2000', '1000'], coins: ['500', '100', '50', '10', '5', '1'] });
    expect(plain(String(prop(s.box('1000'), 'label')))).toBe('¥1,000');
    await ionValue(s.box('1000'), '5', 'ionInput');
    await ionValue(s.box('1'), '3', 'ionInput');
    expect(plain(s.inDoc('cash-register-count-total')?.textContent ?? '')).toContain('¥5,003');
  });

  it('the server’s refusal is read in the window', async () => {
    const s = await setup();
    await s.result(CURRENCY, EUR);
    await ionValue(s.box('20'), '1', 'ionInput');
    s.answer(409, { error: { code: 'cash_register.session_not_open', message: 'That cash session is closed: a closed session takes no new movements.' } });
    await s.submit();
    expect(s.inDoc('cash-register-count-error')?.textContent).toContain('That cash session is closed');
    expect(s.wrapper.emitted('counted')).toBeUndefined();
  });
});

describe('CountModal: an answer lost on its way (hub#4531)', () => {
  async function lostOnce(locale: 'en' | 'es' = 'en') {
    const s = await setup(locale);
    await s.result(CURRENCY, EUR);
    await ionValue(s.box('50'), '2', 'ionInput');
    s.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
    await s.submit();
    return s;
  }

  it('says it could not confirm the count, and «Register count» again is the same attempt that the server answers', async () => {
    const s = await lostOnce();
    expect(s.inDoc('cash-register-count-error')?.textContent?.trim()).toBe(
      'We couldn’t confirm whether the count was recorded. Recording it again won’t record it twice.',
    );
    expect(s.wrapper.emitted('counted')).toBeUndefined();
    s.answer(201, { id: 'c1', type: 'closing', total: 10000 });
    await s.submit();
    const [first, again] = s.sent().map((call) => (call.body as { attempt_key: string }).attempt_key);
    expect([first, again]).toEqual([COUNT_KEY, first]);
    expect(s.wrapper.emitted('counted')).toEqual([[{ type: 'closing', total: 10000 }]]);
  });

  it('speaks Spanish', async () => {
    const s = await lostOnce('es');
    expect(s.inDoc('cash-register-count-error')?.textContent?.trim()).toBe(
      'No hemos podido confirmar si el arqueo se registró. Si vuelves a registrarlo no se duplicará.',
    );
  });
});

describe('CountModal: unsaved changes ask before closing (hub#1031, hub#1234, BASE-F05)', () => {
  it('a counted box: Back, «Cancel», the «×», Escape and a tap outside ask «Discard changes?»; emptied again, Back closes', async () => {
    const s = await setup();
    await s.result(CURRENCY, EUR);
    const { expectUnsavedFormAsksBeforeClosing } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUnsavedFormAsksBeforeClosing({
      overlay: () => s.inDoc('cash-register-count'),
      change: () => ionValue(s.box('50'), '2', 'ionInput'),
      restore: () => ionValue(s.box('50'), '', 'ionInput'),
    });
  });
  it('as opened, «Cancel», the «×», Escape and a tap outside close it without asking', async () => {
    const { expectUntouchedWindowClosesAtOnce } = await import('../../../../base/frontend/__tests__/unsaved-form');
    await expectUntouchedWindowClosesAtOnce(await setup(), 'cash-register-count');
  });
});

describe('CountModal: the total typed by hand, read as every amount of the Hub', () => {
  itReadsAmountsAsTheHub({
    open: async () => {
      const s = await setup();
      await s.result(CURRENCY, { ...EUR, bills: [], coins: [] });
      return s;
    },
    field: 'cash-register-count-total-input',
    submit: 'cash-register-count-submit',
    amount: (body) => body.total,
  });
});
