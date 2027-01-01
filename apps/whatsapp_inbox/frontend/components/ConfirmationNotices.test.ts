// The notices that tell a customer, by WhatsApp, that the business confirmed their booking (WHATSAPP_INBOX-F23, F26): each a
// ready-made automation of Automatizaciones turned on and off here.
import { describe, expect, it } from 'vitest';

import { type MountOptions, mountInbox, OWNER, settle } from '../__tests__/mount-inbox';
import ConfirmationNotices from './ConfirmationNotices.vue';

const TABLE = 'whatsapp_inbox/reservation_confirmed';
const DIARY = 'whatsapp_inbox/appointment_confirmed';
const session = { ...OWNER, permissions: [...OWNER.permissions, 'flow.view', 'flow.manage'] };

async function mount(on: Record<string, boolean | null>, options: MountOptions = {}) {
  const page = await mountInbox(ConfirmationNotices, { session, ...options });
  await page.live();
  const recipes = Object.entries(on).map(([ref, enabled]) => ({ ref, installed: enabled === null ? null : { enabled } }));
  await page.result('flow.recipe.list', { recipes, set_aside: [] });
  return page;
}
type Page = Awaited<ReturnType<typeof mount>>;

const toggle = (page: Page, which: string) => page.find(`whatsapp-inbox-notice-${which}`);
const checked = (page: Page, which: string) => (toggle(page, which).element as HTMLElement & { checked?: boolean }).checked;

async function flip(page: Page, which: string, on: boolean) {
  toggle(page, which).element.dispatchEvent(new CustomEvent('ionChange', { detail: { checked: on } }));
  await settle();
}

const posted = (page: Page) => page.sent().filter((call) => call.method === 'POST').map((call) => [call.path.split('/').pop(), call.body]);

describe('ConfirmationNotices', () => {
  it('shows only the ones this business can have, each as it is', async () => {
    const page = await mount({ [TABLE]: true });
    expect(checked(page, 'reservation')).toBe(true);
    expect(toggle(page, 'appointment').exists()).toBe(false);
  });

  it('shows nothing when it can have none', async () => {
    expect((await mount({})).find('whatsapp-inbox-notices').exists()).toBe(false);
  });

  it('turns one on and another off at once', async () => {
    const page = await mount({ [TABLE]: true, [DIARY]: null });
    await flip(page, 'appointment', true);
    await flip(page, 'reservation', false);
    expect(posted(page)).toEqual([['enable', { recipe: DIARY }], ['disable', { recipe: TABLE }]]);
  });

  it('says in Spanish that it could not and goes back', async () => {
    const api = () => Response.json({ error: { code: 'internal_error', message: 'x' } }, { status: 500 });
    const page = await mount({ [TABLE]: false }, { api, locale: 'es' });
    await flip(page, 'reservation', true);
    expect(page.find('whatsapp-inbox-notices-error').text()).toContain('No se pudo guardar el aviso.');
    expect(checked(page, 'reservation')).toBe(false);
  });
});
