import { afterEach, describe, expect, it } from 'vitest';

import { EMPLOYEE, errorFrame, flush, ionProp, mountBase, subId } from '../__tests__/mount-base';
import type { AccessSettingsOut } from '../../../frontend/generated/operation-types/base';
import PinPolicyCard from './PinPolicyCard.vue';

const FACTORY: AccessSettingsOut = { pin_policy: 'per_shift', pin_inactivity_minutes: 5, pin_length: 4, can_change: true };

async function card(data: AccessSettingsOut | null = FACTORY, options: Parameters<typeof mountBase>[1] = {}, refuse = false) {
  const mounted = await mountBase(PinPolicyCard, {
    ...options,
    onApi: ({ init }) =>
      refuse
        ? Response.json({ error: { code: 'unexpected', message: 'boom' } }, { status: 500 })
        : Response.json({ ...(data ?? FACTORY), ...JSON.parse(String(init.body)) }),
  });
  const call = await mounted.live();
  if (data) await mounted.result(call, 'base.access.settings', data);
  const sent = () =>
    mounted.net.api.filter((c) => c.url.startsWith('/api/access/settings/update')).map((c) => JSON.parse(String(c.init.body)));
  const fire = async (testid: string, detail: Record<string, unknown>) => {
    mounted.wrapper.get(`[data-testid="${testid}"]`).element.dispatchEvent(new CustomEvent('ionChange', { detail }));
    await flush();
  };
  return { ...mounted, call, sent, fire };
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('PinPolicyCard', () => {
  it('on: what it means, when it asks again and the digits', async () => {
    const { wrapper } = await card();
    expect(ionProp(wrapper, 'pin-policy-show', 'checked')).toBe(true);
    expect(wrapper.text()).toContain('Staff choose their name and type their PIN');
    expect(ionProp(wrapper, 'pin-policy-again', 'value')).toBe('shift');
    expect(wrapper.text()).toContain('The PIN pad asks again when the session ends');
    expect(ionProp(wrapper, 'pin-policy-digits', 'value')).toBe('4');
  });

  it('a stop of minutes asks always, after those idle minutes, and says what happens', async () => {
    const { wrapper, sent, fire } = await card();
    await fire('pin-policy-again', { value: '10' });
    expect(sent()).toEqual([{ pin_policy: 'always', pin_inactivity_minutes: 10 }]);
    expect(wrapper.text()).toContain('A till nobody touches for 10 minutes closes the session and shows the PIN pad');
  });

  it.each([
    { locale: 'en' as const, says: 'A till nobody touches for 1 minute closes the session' },
    { locale: 'es' as const, says: 'Una caja que nadie toca durante 1 minuto cierra la sesión' },
  ])('says the one-minute stop in the singular ($locale)', async ({ locale, says }) => {
    const { wrapper } = await card({ ...FACTORY, pin_policy: 'always', pin_inactivity_minutes: 1 }, { locale });
    expect(wrapper.text()).toContain(says);
  });

  it('«Until signing out» is per shift', async () => {
    const { sent, fire } = await card({ ...FACTORY, pin_policy: 'always', pin_inactivity_minutes: 15 });
    await fire('pin-policy-again', { value: 'shift' });
    expect(sent()).toEqual([{ pin_policy: 'per_shift' }]);
  });

  it('off: nobody types a PIN, and the consequence is spelled out; on again is the factory choice', async () => {
    const { wrapper, sent, fire } = await card({ ...FACTORY, pin_policy: 'always', pin_inactivity_minutes: 15 });
    await fire('pin-policy-show', { checked: false });
    expect(wrapper.text()).toContain('Nobody types a PIN.');
    expect(wrapper.find('[data-testid="pin-policy-again"]').exists()).toBe(false);
    await fire('pin-policy-show', { checked: true });
    expect(sent()).toEqual([{ pin_policy: 'never' }, { pin_policy: 'per_shift' }]);
  });

  it('the digits save on their own', async () => {
    const { wrapper, sent, fire } = await card();
    await fire('pin-policy-digits', { value: '6' });
    expect(sent()).toEqual([{ pin_length: 6 }]);
    expect(ionProp(wrapper, 'pin-policy-digits', 'value')).toBe('6');
  });

  it.each([
    {
      locale: 'en' as const,
      says: 'Each person types as many digits as their PIN has, so the keypad enters at the last one instead of asking you to confirm. New PINs take this length; the PINs in use keep theirs until their owner changes them.',
    },
    {
      locale: 'es' as const,
      says: 'Cada persona teclea tantos dígitos como tiene su PIN, así que el teclado entra al último en vez de pedirte confirmar. Los PIN nuevos tienen esta longitud; los que ya se usan conservan la suya hasta que su dueño los cambie.',
    },
  ])('under the digits, new PINs take them and the PINs in use keep theirs ($locale)', async ({ locale, says }) => {
    const { wrapper } = await card(FACTORY, { locale });
    expect(wrapper.text()).toContain(says);
  });

  it('a refusal keeps what the Hub has and says so', async () => {
    const { wrapper, fire } = await card(FACTORY, {}, true);
    await fire('pin-policy-digits', { value: '6' });
    expect(ionProp(wrapper, 'pin-policy-digits', 'value')).toBe('4');
    expect(wrapper.get('[data-testid="pin-policy-error"]').text()).toContain('Could not change it.');
  });

  it('whoever does not run the hub sees it, disabled, and why', async () => {
    const { wrapper } = await card({ ...FACTORY, can_change: false }, { session: EMPLOYEE });
    expect(ionProp(wrapper, 'pin-policy-show', 'disabled')).toBe(true);
    expect(wrapper.text()).toContain('Only an administrator can change whether it asks.');
  });

  it('settings that cannot be read say so', async () => {
    const { wrapper, call, client } = await card(null);
    call.push(errorFrame(subId(client, 'base.access.settings'), 'unexpected'));
    await flush();
    expect(wrapper.find('[data-testid="pin-policy-load-error"]').exists()).toBe(true);
  });
});
