// The answer of a tip or of a payout lost on its way (TIP-F03, F04, F05, F12): the server recorded it, the connection
// was cut and pressing again moved the money twice. The window says that it could not be confirmed, and pressing again
// is the same attempt, which the server answers with what it had recorded. Opened again, it is another one.
import { describe, expect, it } from 'vitest';

import { lastOfIsAnotherAttempt, openedAgain } from '../../../../base/frontend/__tests__/attempts';
import { click, flush, ionValue } from '../../../../base/frontend/__tests__/mount-in-shell';
import { MANAGER, mountTip } from '../__tests__/mount-tip';
import PayoutModal from './PayoutModal.vue';
import TipFormModal from './TipFormModal.vue';

type Locale = 'en' | 'es';
type Mounted = Awaited<ReturnType<typeof mountTip>>;

interface Window {
  path: string;
  testid: string;
  key: RegExp;
  said: Record<Locale, string>;
  open: (locale: Locale) => Promise<Mounted>;
  fill: (m: Mounted) => Promise<void>;
  /** The amount typed, corrected before pressing again. */
  amount: string;
}

const tipForm = async (locale: Locale) => {
  const m = await mountTip(TipFormModal, { props: { open: true }, locale, session: MANAGER });
  await m.live();
  await m.result('tip.settings.get', { enabled: true, allow_custom: true, preselected: 0, methods: [] });
  return m;
};
const TIP_SAID: Record<Locale, string> = {
  en: 'We couldn’t confirm whether the tip was recorded. Saving again won’t record it twice.',
  es: 'No hemos podido confirmar si la propina se anotó. Si vuelves a guardar no se duplicará.',
};
const TIP = { path: '/api/tip/tips', testid: 'tip-form', key: /^tip-[0-9a-f-]{36}$/, said: TIP_SAID, open: tipForm, amount: 'tip-form-amount' };

const WINDOWS: Record<string, Window> = {
  'To the pool, no receipt': {
    ...TIP,
    fill: async (m) => {
      m.inDoc('tip-form-target')?.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 'pool' } }));
      await flush();
      await ionValue(m.inDoc('tip-form-amount'), '12', 'ionInput');
    },
  },
  'Of a sale': {
    ...TIP,
    fill: async (m) => {
      await ionValue(m.inDoc('tip-form-sale'), '20261125-0007', 'ionInput');
      await ionValue(m.inDoc('tip-form-amount'), '2', 'ionInput');
    },
  },
  Pay: {
    path: '/api/tip/payouts',
    testid: 'tip-payout',
    key: /^tip-payout-[0-9a-f-]{36}$/,
    said: {
      en: 'We couldn’t confirm whether the tips were paid. Paying again won’t pay them twice.',
      es: 'No hemos podido confirmar si las propinas se pagaron. Si vuelves a pagar no se pagarán dos veces.',
    },
    open: async (locale) => {
      const person = { member_id: 'm-bea', member_name: 'Bea Gil', pending: 1250 };
      const m = await mountTip(PayoutModal, { props: { open: true, person }, locale });
      await m.live();
      return m;
    },
    fill: (m) => ionValue(m.inDoc('tip-payout-amount'), '2', 'ionInput'),
    amount: 'tip-payout-amount',
  },
};

describe.each(Object.entries(WINDOWS))('«%s» whose answer is lost on its way', (_name, window) => {
  async function setup(locale: Locale = 'en') {
    const m = await window.open(locale);
    m.net.onApi(() => Promise.reject(new TypeError('Failed to fetch')));
    const press = () => click(m.inDoc(`${window.testid}-submit`));
    const error = () => m.inDoc(`${window.testid}-error`)?.textContent?.trim();
    const keys = () => m.sent().filter((call) => call.path === window.path).map((call) => (call.body as { attempt_key?: string }).attempt_key);
    await window.fill(m);
    await press();
    return { ...m, press, error, keys };
  }

  it.each(['en', 'es'] as const)('says that it could not be confirmed (%s)', async (locale) => {
    expect((await setup(locale)).error()).toBe(window.said[locale]);
  });

  it('a failure of the server itself leaves it as unknown too', async () => {
    const s = await setup();
    s.answer(500, { error: { code: 'internal_error', message: 'boom' } });
    await s.press();
    expect(s.error()).toBe(window.said.en);
  });

  it('is the same attempt when pressed again, and closes', async () => {
    const s = await setup();
    s.answer(201, { id: 'x1' });
    await s.press();
    const [lost, again] = s.keys();
    expect(lost).toMatch(window.key);
    expect(again).toBe(lost);
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('changed before pressing again, it says that it was already made, and pressing once more is another attempt', async () => {
    const s = await setup();
    const made = 'It was already made. Again makes another one.';
    s.answer(409, { error: { code: 'tip.attempt_key_reused', message: made } });
    await ionValue(s.inDoc(window.amount), '3', 'ionInput');
    await s.press();
    expect(s.error()).toBe(made);
    await s.press();
    lastOfIsAnotherAttempt(3, s.keys(), window.key);
  });

  it('opened again, is another attempt', async () => {
    const s = await setup();
    await openedAgain(s.wrapper);
    expect(s.error()).toBeUndefined();
    await window.fill(s);
    await s.press();
    lastOfIsAnotherAttempt(2, s.keys(), window.key);
  });
});
