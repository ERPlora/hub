import { afterEach, describe, expect, it } from 'vitest';

import { EMPLOYEE, errorFrame, flush, installedApp, ionProp, ionValue, leaveInstalledApp, mountBase, subId } from '../__tests__/mount-base';
import type { DeviceCurrentOut } from '../../../frontend/generated/operation-types/base';
import DeviceModeCard from './DeviceModeCard.vue';

const SHARED: DeviceCurrentOut = { known: true, mode: 'shared', mode_set_by: '', mode_set_at: null };

async function card(data: DeviceCurrentOut | null = SHARED, options: Parameters<typeof mountBase>[1] = {}, answer?: () => Response) {
  const mounted = await mountBase(DeviceModeCard, { ...options, onApi: answer ?? (() => Response.json({ ...SHARED, mode: 'personal' })) });
  const call = await mounted.live();
  if (data) await mounted.result(call, 'base.device.current', data);
  const choose = async (mode: string) => {
    await ionValue(mounted.wrapper.get('[data-testid="device-mode"]').element, mode);
  };
  const sent = () => mounted.net.api.filter((c) => c.url.startsWith('/api/device/mode')).map((c) => JSON.parse(String(c.init.body)));
  return { ...mounted, call, choose, sent };
}

afterEach(() => {
  leaveInstalledApp();
  document.body.innerHTML = '';
});

describe('DeviceModeCard', () => {
  it('says how the device asks, with both choices and what each one does', async () => {
    const { wrapper } = await card();
    expect(wrapper.text()).toContain('This device');
    // The choices are slotted into ion-radio, whose shadow root hides them from the card's text: read its labels.
    const choices = wrapper.findAll('ion-radio ion-label').map((label) => label.element.innerHTML);
    expect(choices[0]).toContain('Shared — a till or tablet several people use');
    expect(choices[1]).toContain('Personal — a device only you use');
    expect(ionProp(wrapper, 'device-mode', 'value')).toBe('shared');
  });

  it('an administrator changes it, and the mark is the Hub’s answer', async () => {
    const { wrapper, choose, sent } = await card();
    await choose('personal');
    expect(sent()).toEqual([{ mode: 'personal' }]);
    expect(ionProp(wrapper, 'device-mode', 'value')).toBe('personal');
  });

  it('a refusal leaves the mark where it was and says so', async () => {
    const refuse = () => Response.json({ error: { code: 'unexpected', message: 'boom' } }, { status: 500 });
    const { wrapper, choose } = await card(SHARED, {}, refuse);
    await choose('personal');
    expect(ionProp(wrapper, 'device-mode', 'value')).toBe('shared');
    expect(wrapper.get('[data-testid="device-mode-error"]').text()).toContain('Could not change this device.');
  });

  it('without connection the mark goes back to the saved choice, which can be asked for again', async () => {
    let online = false;
    const answer = () => {
      if (!online) throw new TypeError('Failed to fetch');
      return Response.json({ ...SHARED, mode: 'personal' });
    };
    const { wrapper, choose, sent } = await card(SHARED, {}, answer);
    await choose('personal');
    expect(ionProp(wrapper, 'device-mode', 'value')).toBe('shared');
    expect(wrapper.find('[data-testid="device-mode-error"]').exists()).toBe(true);
    online = true;
    await choose('personal');
    expect(sent().at(-1)).toEqual({ mode: 'personal' });
    expect(ionProp(wrapper, 'device-mode', 'value')).toBe('personal');
    expect(wrapper.find('[data-testid="device-mode-error"]').exists()).toBe(false);
  });

  it('whoever does not run the hub sees it, disabled, and why', async () => {
    const { wrapper } = await card(SHARED, { session: EMPLOYEE });
    expect([ionProp(wrapper, 'device-mode-shared', 'disabled'), ionProp(wrapper, 'device-mode-personal', 'disabled')]).toEqual([true, true]);
    expect(wrapper.text()).toContain('Only an administrator can change how people enter on this device.');
  });

  it('a browser that is not a device of the business yet says how to become one', async () => {
    const { wrapper } = await card({ ...SHARED, known: false });
    expect(wrapper.get('[data-testid="device-mode-unknown"]').text()).toContain('enter once here with your account');
    expect(wrapper.find('[data-testid="device-mode"]').exists()).toBe(false);
  });

  it('a device that cannot be read says so', async () => {
    const { wrapper, call, client } = await card(null);
    call.push(errorFrame(subId(client, 'base.device.current'), 'unexpected'));
    await flush();
    expect(wrapper.get('[data-testid="device-mode-load-error"]').text()).toContain('Could not load this device.');
  });

  it('in the computer app it also carries «Start on login», for whoever uses the device; in a browser it does not', async () => {
    const browser = await card(SHARED, { session: EMPLOYEE });
    expect(browser.wrapper.find('[data-testid="device-autostart"]').exists()).toBe(false);
    browser.wrapper.unmount();

    installedApp('direct', { autostart_is_enabled: () => false });
    const { wrapper } = await card(SHARED, { session: EMPLOYEE });
    await flush();
    expect(wrapper.get('[data-testid="device-mode-card"] [data-testid="device-autostart"]').text()).toContain('Start on login');
  });
});
