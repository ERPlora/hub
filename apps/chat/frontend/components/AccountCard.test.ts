// AccountCard (CHAT-F01, F02, F03): the accounts connected in the Email inbox, by their address, one to pick for the
// chat; without any, «There is no account in the Email inbox» with «Connect account».
import { describe, expect, it } from 'vitest';

import { click, ionValue, mountChat } from '../__tests__/mount-chat';
import AccountCard from './AccountCard.vue';

const CITAS = 'citas@salonaurora.example';
const INFO = 'info@salonaurora.example';
const ACCOUNTS = [{ address: CITAS }, { address: INFO }];

async function card(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  return mountChat(AccountCard, { props: { accounts: ACCOUNTS, account: CITAS, ...props }, locale });
}

describe('AccountCard', () => {
  it('lists the inbox’s accounts by their address, the chat’s one marked', async () => {
    const s = await card();
    expect(s.find('chat-account').find('h2').text()).toBe('Chat account');
    const value = (el: Element | null) => (el as (Element & { value?: unknown }) | null)?.value;
    expect(s.wrapper.findAll('ion-radio').map((radio) => [value(radio.element), radio.text()])).toEqual([
      [CITAS, CITAS],
      [INFO, INFO],
    ]);
    expect(value(s.inDoc('chat-account-group'))).toBe(CITAS);
    expect(s.find('chat-account-empty').exists()).toBe(false);
  });

  it('picks another account', async () => {
    const s = await card();
    await ionValue(s.inDoc('chat-account-group'), INFO);
    expect(s.wrapper.emitted('update:account')).toEqual([[INFO]]);
  });

  it('without any account, says so and offers to connect one', async () => {
    const s = await card({ accounts: [], account: '' });
    expect(s.find('chat-account-empty').text()).toContain('There is no account in the Email inbox');
    expect(s.find('chat-account-group').exists()).toBe(false);
    await click(s.inDoc('chat-account-connect'));
    expect(s.wrapper.emitted('connect')).toEqual([[]]);
    expect(s.find('chat-account-connect').text()).toBe('Connect account');
  });

  it('speaks Spanish', async () => {
    const s = await card({ accounts: [], account: '' }, 'es');
    expect(s.find('chat-account').find('h2').text()).toBe('Cuenta del chat');
    expect(s.find('chat-account-empty').text()).toContain('No hay ninguna cuenta en la Bandeja de correo');
    expect(s.find('chat-account-connect').text()).toBe('Conectar cuenta');
  });
});
