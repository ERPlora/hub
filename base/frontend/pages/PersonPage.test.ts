import { CopyLinkButton } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { afterEach, describe, expect, it } from 'vitest';

import { EMPLOYEE, errorFrame, flush, installedApp, leaveInstalledApp, mountBase, subId, tap } from '../__tests__/mount-base';
import { itReleasesOnLeave, pageEnters, pageLeft } from '../__tests__/page-view';
import type { PersonDetailOut } from '../../../frontend/generated/operation-types/base';
import PersonPage from './PersonPage.vue';

const MEMBERS_URL = 'http://localhost:8001/businesses/0199a1b2-0000-7000-8000-000000000001/members';

function detail(fields: Partial<PersonDetailOut> = {}): PersonDetailOut {
  return {
    id: 'saas:3',
    name: 'Eva Gil',
    initials: 'EG',
    email: 'eva@example.com',
    role: 'hub_employee',
    role_name: 'Empleado',
    ways: { account: true, pin: true, badge: false },
    access: 'Cuenta + PIN',
    entered: true,
    me: false,
    pin_set_at: '2026-10-20T09:00:00Z',
    badge_set_at: null,
    business_role: null,
    role_refusal: null,
    may: { remove_pin: true, set_badge: true, give_role: true },
    ...fields,
  };
}

/** What the page posted: [path, body]. */
function posted(m: { net: { api: { url: string; init: RequestInit }[] } }) {
  return m.net.api.map((call) => [new URL(call.url, 'http://a.localhost').pathname, JSON.parse(String(call.init.body))]);
}

async function open(options: Parameters<typeof mountBase>[1] = {}) {
  document.head.innerHTML = `<script id="hub-home" type="application/json">${JSON.stringify({ name: 'Bar', plan_url: '', members_url: MEMBERS_URL })}</script>`;
  const m = await mountBase(PersonPage, { path: '/employees/saas:3', routes: ['/employees', '/employees/:person'], ...options });
  const call = await m.live();
  return { ...m, call };
}

function badgeBurst(card: string) {
  let at = 1_000_000;
  const now = Date.now;
  Date.now = () => at;
  for (const key of [...card, 'Enter']) {
    at += 5;
    document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  }
  Date.now = now;
}

/** Types into an `ion-input` as Ionic tells it: its `ionInput` event. */
function type(field: { element: Element }, value: string) {
  field.element.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
}

/** What an `ion-input` holds: its property, or the attribute Vue leaves on an element it does not know. */
function valueOf(field: { element: Element }) {
  return (field.element as HTMLInputElement).value ?? field.element.getAttribute('value');
}

afterEach(() => {
  leaveInstalledApp();
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

describe('PersonPage', () => {
  it('follows the person of the address live', async () => {
    const m = await open();
    expect(m.client.stream.subscriptions('base.person.detail').map((sub) => sub.params)).toEqual([{ person: 'saas:3' }]);
  });

  it('their details, changed on erplora.com, and since when they have a PIN', async () => {
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.person.detail', detail());
    expect(m.wrapper.text()).toContain('Eva Gil');
    expect(m.wrapper.text()).toContain('eva@example.com');
    expect(m.wrapper.text()).toContain('Empleado');
    expect(m.wrapper.get('a[data-testid="person-open-saas"]').attributes('href')).toBe(MEMBERS_URL);
    expect(m.wrapper.get('[data-testid="person-pin"]').text()).toContain('Tiene PIN desde el');
    expect(m.wrapper.get('[data-testid="person-badge"]').text()).toContain('Sin placa.');
  });

  // The installed app opens nothing on a `_blank` link; the system browser does.
  it('in the installed app «Open on erplora.com» opens the system browser; the Google Play copy has none', async () => {
    const invoke = installedApp('direct');
    const m = await open();
    await m.result(m.call, 'base.person.detail', detail());
    await flush();
    const click = tap(m.wrapper.get('[data-testid="person-open-saas"]').element);
    await flush();
    expect(click.defaultPrevented).toBe(true);
    expect(invoke).toHaveBeenCalledWith('open_external_url', { url: MEMBERS_URL });
    m.wrapper.unmount();

    leaveInstalledApp();
    installedApp('play');
    const play = await open();
    await play.result(play.call, 'base.person.detail', detail());
    await flush();
    expect(play.wrapper.find('[data-testid="person-open-saas"]').exists()).toBe(false);
  });

  it('their role in this business, under their details, which say the role of the invitation comes from erplora.com', async () => {
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.person.detail', detail());
    const cards = m.wrapper.findAll('section.settings-card').map((card) => card.attributes('data-testid'));
    expect(cards.slice(0, 2)).toEqual(['person-data', 'person-role']);
    expect(m.wrapper.get('[data-testid="person-data"]').text()).toContain('Rol de la invitación');
    expect(m.wrapper.get('[data-testid="person-data"]').text()).toContain('El email y el rol de la invitación se cambian en erplora.com.');
    expect(m.client.stream.subscriptions('base.role.list')).toHaveLength(1);
  });

  // The name shown is the one the person writes in their «My profile»; erplora.com's «Members» has nowhere to write it.
  it('says each person writes their own name in «My profile», and that the email and the invitation’s role are changed on erplora.com', async () => {
    for (const [locale, said] of [
      ['es', 'Cada persona escribe su nombre en «Mi perfil». El email y el rol de la invitación se cambian en erplora.com.'],
      ['en', 'Each person writes their name in “My profile”. The email and the role of the invitation are changed on erplora.com.'],
    ] as const) {
      const m = await open({ locale });
      await m.result(m.call, 'base.person.detail', detail());
      expect(m.wrapper.get('[data-testid="person-data"]').text()).toContain(said);
      m.wrapper.unmount();
    }
  });

  it('«Remove the PIN» asks first, then the PIN goes', async () => {
    const m = await open({ onApi: () => Response.json(detail({ ways: { account: true, pin: false, badge: false }, pin_set_at: null })), locale: 'es' });
    await m.result(m.call, 'base.person.detail', detail());
    await m.wrapper.get('[data-testid="person-pin-remove"]').trigger('click');
    await flush();
    expect(document.body.textContent).toContain('Eva Gil dejará de entrar en las cajas con su PIN.');
    expect(posted(m)).toEqual([]);
    (document.querySelector('[data-testid="person-pin-confirm-submit"]') as HTMLElement).click();
    await flush();
    expect(posted(m)).toEqual([['/api/people/pin/remove', { person: 'saas:3' }]]);
  });

  it('without a PIN there is nothing to remove, and where it is chosen is said', async () => {
    const m = await open();
    await m.result(m.call, 'base.person.detail', detail({ ways: { account: true, pin: false, badge: false }, pin_set_at: null }));
    expect(m.wrapper.find('[data-testid="person-pin-remove"]').exists()).toBe(false);
    expect(m.wrapper.get('[data-testid="person-pin"]').text()).toContain('the person chooses it in “My profile”');
  });

  it('a reader’s burst fills the badge, and «Save badge» gives it', async () => {
    const m = await open({
      onApi: () => Response.json(detail({ ways: { account: true, pin: true, badge: true }, badge_set_at: '2026-10-24T09:00:00Z' })),
    });
    await m.result(m.call, 'base.person.detail', detail());
    badgeBurst('CARD0003');
    await flush();
    expect(valueOf(m.wrapper.get('[data-testid="person-badge-input"]'))).toBe('CARD0003');
    await m.wrapper.get('[data-testid="person-badge-save"]').trigger('click');
    await flush();
    expect(posted(m)).toEqual([['/api/people/badge', { person: 'saas:3', badge: 'CARD0003' }]]);
  });

  it('what is no badge is said under the field and never sent', async () => {
    const m = await open({ onApi: () => Response.json(detail()) });
    await m.result(m.call, 'base.person.detail', detail());
    type(m.wrapper.get('[data-testid="person-badge-input"]'), 'ab');
    await m.wrapper.get('[data-testid="person-badge-save"]').trigger('click');
    await flush();
    expect(m.wrapper.get('[data-testid="person-badge-error"]').text()).toBe(
      'A badge has 4 to 64 characters: letters, digits, “-” and “_”.',
    );
    expect(posted(m)).toEqual([]);
  });

  it('a card somebody else carries, or too many tried, is told from its code', async () => {
    const m = await open({
      onApi: () => Response.json({ error: { code: 'base.badge_taken', message: 'Taken (server words)', fields: { badge: 'Taken (server words)' } } }, { status: 409 }),
    });
    await m.result(m.call, 'base.person.detail', detail());
    type(m.wrapper.get('[data-testid="person-badge-input"]'), 'CARD-0004');
    await m.wrapper.get('[data-testid="person-badge-save"]').trigger('click');
    await flush();
    expect(m.wrapper.get('[data-testid="person-badge-error"]').text()).toContain('Somebody else already carries that badge.');
  });

  it('a badge kept can be taken away', async () => {
    const m = await open({ onApi: () => Response.json(detail()) });
    await m.result(m.call, 'base.person.detail', detail({ ways: { account: true, pin: true, badge: true }, badge_set_at: '2026-10-24T09:00:00Z' }));
    expect(m.wrapper.get('[data-testid="person-badge"]').text()).toContain('Has a badge since');
    await m.wrapper.get('[data-testid="person-badge-remove"]').trigger('click');
    await flush();
    expect(posted(m)).toEqual([['/api/people/badge/remove', { person: 'saas:3' }]]);
  });

  it('what this administrator may not change is said, never offered', async () => {
    const m = await open();
    await m.result(
      m.call,
      'base.person.detail',
      detail({ role: 'hub_owner', ways: { account: true, pin: true, badge: true }, may: { remove_pin: false, set_badge: false, give_role: false } }),
    );
    expect(m.wrapper.find('[data-testid="person-pin-remove"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="person-badge-input"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="person-badge-remove"]').exists()).toBe(false);
    expect(m.wrapper.text()).toContain("Only the owner changes the owner's way in.");
  });

  it('one’s own badge is not one’s to give', async () => {
    const m = await open();
    await m.result(m.call, 'base.person.detail', detail({ me: true, role: 'hub_admin', may: { remove_pin: true, set_badge: false, give_role: false } }));
    expect(m.wrapper.find('[data-testid="person-badge-input"]').exists()).toBe(false);
    expect(m.wrapper.text()).toContain('Nobody registers their own badge');
  });

  it('a person who is not in this business, or a page that cannot be read, says so', async () => {
    const m = await open();
    m.call.push(errorFrame(subId(m.client, 'base.person.detail'), 'base.person_not_found'));
    await flush();
    expect(m.wrapper.text()).toContain('This person is not in this business.');
    const other = await open();
    other.call.push(errorFrame(subId(other.client, 'base.person.detail'), 'server_error'));
    await flush();
    expect(other.wrapper.text()).toContain('This person could not be opened.');
  });

  // Somebody who does not run the business reaches a person's address: a link, or the till switching to them on it.
  it('whoever may not open it gets «No access» with who can give it, never a failure to retry', async () => {
    const m = await open({ session: EMPLOYEE });
    m.call.push(errorFrame(subId(m.client, 'base.person.detail'), 'permission_denied'));
    await flush();
    expect(m.wrapper.find('[data-testid="person-error"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="no-access"]').exists()).toBe(true);
    await m.result(m.call, 'base.access.grantors', { grantors: [{ name: 'Olga Ruiz' }] });
    expect(m.wrapper.findAll('[data-testid="no-access-grantor"]').map((row) => row.text())).toEqual([
      expect.stringContaining('Olga Ruiz'),
    ]);
  });

  it('a failure that is no refusal says so, and «Retry» reads the person again', async () => {
    const m = await open();
    m.call.push(errorFrame(subId(m.client, 'base.person.detail'), 'internal_error'));
    await flush();
    expect(m.wrapper.find('[data-testid="no-access"]').exists()).toBe(false);
    const streams = m.net.streams.length;
    await m.wrapper.get('[data-testid="person-error"] ion-button').trigger('click');
    await flush();
    expect(m.net.streams.length).toBeGreaterThan(streams);
    await m.result(m.net.lastStream(), 'base.person.detail', detail());
    expect(m.wrapper.find('[data-testid="person-error"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="person-data"]').exists()).toBe(true);
  });

  it('the person carries «Copy link» in the bar once read: the page is at its own address', async () => {
    const m = await open();
    expect(m.wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
    await m.result(m.call, 'base.person.detail', detail());
    expect(m.wrapper.findComponent(AppPage).findComponent(CopyLinkButton).attributes('data-testid')).toBe('person-copy-link');
    const gone = await open();
    gone.call.push(errorFrame(subId(gone.client, 'base.person.detail'), 'base.person_not_found'));
    await flush();
    expect(gone.wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
  });
});

describe('PersonPage: a badge typed and discarded on the way out', () => {
  async function typed() {
    const m = await open();
    await m.result(m.call, 'base.person.detail', detail());
    const field = () => m.wrapper.get('[data-testid="person-badge-input"]');
    return { ...m, field, change: async () => type(field(), 'CARD-0004'), shown: () => valueOf(field()) };
  }

  itReleasesOnLeave(typed, 'a badge typed and discarded on the way out is gone when the person is opened again');

  it('a badge typed stays when another person opens over this one: going to another person asks nothing', async () => {
    const m = await typed();
    await m.change();
    await flush();
    await m.router.push('/employees/saas:4');
    pageLeft(m.wrapper);
    await m.router.push('/employees/saas:3');
    pageEnters(m.wrapper);
    await flush();
    expect(m.shown()).toBe('CARD-0004');
  });

  async function leftAndBack(m: Awaited<ReturnType<typeof open>>): Promise<void> {
    await m.router.push('/tax/settings');
    pageLeft(m.wrapper);
    await flush();
    await m.router.push('/employees/saas:3');
    pageEnters(m.wrapper);
    await flush();
  }

  const shownWithItsError = (m: Awaited<ReturnType<typeof typed>>) => [m.shown(), m.wrapper.find('[data-testid="person-badge-error"]').exists()];

  it('a refused badge discarded on the way out is gone, and so is why it was refused', async () => {
    const m = await typed();
    m.net.onApi(() => Response.json({ error: { code: 'base.badge_taken', message: 'Taken' } }, { status: 409 }));
    await m.change();
    await m.wrapper.get('[data-testid="person-badge-save"]').trigger('click');
    await flush();
    await leftAndBack(m);
    expect(shownWithItsError(m)).toEqual(['', false]);
  });

  it('a badge on its way as the page is left is not discarded: refused out of sight, it is there with why', async () => {
    const m = await typed();
    let refuse!: (response: Response) => void;
    m.net.onApi(() => new Promise<Response>((resolve) => (refuse = resolve)));
    await m.change();
    await m.wrapper.get('[data-testid="person-badge-save"]').trigger('click');
    await flush();
    await m.router.push('/tax/settings');
    pageLeft(m.wrapper);
    refuse(Response.json({ error: { code: 'base.badge_taken', message: 'Taken' } }, { status: 409 }));
    await flush();
    await m.router.push('/employees/saas:3');
    pageEnters(m.wrapper);
    await flush();
    expect(shownWithItsError(m)).toEqual(['CARD-0004', true]);
  });
});
