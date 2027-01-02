import { applySurface } from '@erplora/ui/shell';
import { clearLayout, columnHeaders, layOutBox, listQueryOf, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, onTestFinished, vi } from 'vitest';

import {
  ADMIN,
  EMPLOYEE,
  errorFrame,
  flush,
  followPass,
  installedApp,
  leaveInstalledApp,
  mountBase,
  passRefused,
  placedUpgrade,
  SIGNED,
  subId,
  tap,
} from '../__tests__/mount-base';
import { expectReconnectingWhileTheTableLoads } from '../__tests__/offline-screen';
import type { PersonOut, SeatsOut } from '../../../frontend/generated/operation-types/base';
import PeopleList from './PeopleList.vue';
import { layOutPhone } from '../../../frontend/testing/table-box';

const MEMBERS_URL = 'http://localhost:8001/businesses/0199a1b2-0000-7000-8000-000000000001/members';
const PLAN_URL = 'http://localhost:8001/store/plans?business=0199a1b2-0000-7000-8000-000000000001';

function person(fields: Partial<PersonOut> = {}): PersonOut {
  return {
    id: 'saas:1',
    name: 'Olga Ruiz',
    initials: 'OR',
    email: 'olga@example.com',
    role: 'hub_owner',
    role_name: 'Owner',
    ways: { account: true, pin: false, badge: false },
    access: 'Account',
    entered: true,
    me: false,
    ...fields,
  };
}

const PEOPLE: PersonOut[] = [
  person({ me: true }),
  person({ id: 'saas:3', name: 'Eva Gil', initials: 'EG', email: 'eva@example.com', role: 'hub_employee', role_name: 'Employee', ways: { account: true, pin: true, badge: true }, access: 'Account + PIN + Badge' }),
  person({ id: 'saas:5', name: 'Nuria', initials: 'N', email: 'nuria@example.com', role: 'hub_manager', role_name: 'Manager', entered: false }),
];
const SEATS: SeatsOut = { known: true, used: 3, limit: 5, full: false };

function embed(block: object | null) {
  document.head.innerHTML = block ? `<script id="hub-home" type="application/json">${JSON.stringify(block)}</script>` : '';
}

async function open(options: Parameters<typeof mountBase>[1] = {}) {
  const m = await mountBase(PeopleList, { path: '/employees', routes: ['/employees', '/employees/:person'], ...options });
  const call = await m.live();
  return { ...m, call };
}

afterEach(() => {
  vi.restoreAllMocks();
  applySurface('web');
  leaveInstalledApp();
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

describe('PeopleList', () => {
  it('follows the people of the business live, and says it is loading meanwhile', async () => {
    const m = await open();
    expect(m.client.stream.subscriptions('base.person.list').map((sub) => sub.params)).toEqual([{}]);
    expect(m.wrapper.find('[data-testid="people-loading"]').exists() || m.wrapper.text().includes('Loading')).toBe(true);
  });

  it('a row per person: name (with «You»), email, role, how they get in and whether they entered', async () => {
    const m = await open({ locale: 'es' });
    // The server names each role in the reader's language.
    const spoken: Record<string, string> = { 'saas:1': 'Propietario', 'saas:3': 'Empleado', 'saas:5': 'Encargado' };
    const people = PEOPLE.map((one) => ({ ...one, role_name: spoken[one.id] }));
    await m.result(m.call, 'base.person.list', { people, seats: SEATS });
    const rows = m.wrapper.findAll('[data-testid="people-row"]');
    expect(rows).toHaveLength(3);
    expect(rows[0].find('.user-avatar').text()).toBe('OR');
    expect(rows[0].find('.data-table__identity-title').text()).toBe('Olga Ruiz');
    expect(rows[0].find('[data-testid="people-you"]').text()).toBe('Tú');
    expect(rows[1].find('[data-testid="people-you"]').exists()).toBe(false);
    expect(rows[0].text()).toContain('Propietario');
    expect(rows[1].text()).toContain('Account + PIN + Badge');
    expect(rows[1].find('[data-testid="people-status"]').text()).toBe('Activo');
    expect(rows[2].find('[data-testid="people-status"]').text()).toBe('Aún no ha entrado');
    expect(rows[2].text()).toContain('Encargado');
  });

  it('«Role» is the one that rules them here: the business’s own by its name, not their invitation’s (BASE-F130)', async () => {
    const m = await open();
    const cashier = person({ id: 'saas:3', name: 'Eva Gil', initials: 'EG', role: 'hub_employee', role_name: 'Cashier' });
    await m.result(m.call, 'base.person.list', { people: [PEOPLE[0], cashier], seats: SEATS });
    expect(rowCells(m.wrapper, 'saas:3')).toContain('Cashier');
    expect(rowCells(m.wrapper, 'saas:3')).not.toContain('Employee');
  });

  it('on a phone keeps each person and whether they entered; role and access open under the row', async () => {
    layOutPhone();
    const m = await open();
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: SEATS });
    expect(columnHeaders(m.wrapper)).toEqual(['User', 'Status']);
    expect(await openRow(m.wrapper, 'saas:3')).toEqual({ Role: 'Employee', Access: 'Account + PIN + Badge' });
  });

  it('also on the narrowest phones (360 px wide), whose list has a box of 326 px', async () => {
    layOutBox(326, 360);
    onTestFinished(clearLayout);
    const m = await open();
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: SEATS });
    expect(columnHeaders(m.wrapper)).toEqual(['User', 'Status']);
  });

  it('the places taken against the plan’s limit', async () => {
    const m = await open();
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: SEATS });
    expect(m.wrapper.find('[data-testid="people-seats"]').text()).toBe('3 of 5 places taken');
    expect(m.wrapper.find('[data-testid="people-full"]').exists()).toBe(false);
  });

  it('no limit, or a plan it does not know yet, never says a place is missing', async () => {
    const m = await open();
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: { known: true, used: 3, limit: null, full: false } });
    expect(m.wrapper.find('[data-testid="people-seats"]').text()).toBe('3 people · no limit');
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: { known: false, used: 3, limit: null, full: false } }, 2);
    expect(m.wrapper.find('[data-testid="people-seats"]').text()).toBe('3 people');
  });

  it('one person, or a plan of one place, is said in the singular', async () => {
    const m = await open({ locale: 'es' });
    const one = PEOPLE.slice(0, 1);
    await m.result(m.call, 'base.person.list', { people: one, seats: { known: false, used: 1, limit: null, full: false } });
    expect(m.wrapper.find('[data-testid="people-seats"]').text()).toBe('1 persona');
    await m.result(m.call, 'base.person.list', { people: one, seats: { known: true, used: 1, limit: null, full: false } }, 2);
    expect(m.wrapper.find('[data-testid="people-seats"]').text()).toBe('1 persona · sin límite');
    await m.result(m.call, 'base.person.list', { people: one, seats: { known: true, used: 1, limit: 1, full: true } }, 3);
    expect(m.wrapper.find('[data-testid="people-seats"]').text()).toBe('1 de 1 plaza ocupada');
    const en = await open();
    await en.result(en.call, 'base.person.list', { people: one, seats: { known: false, used: 1, limit: null, full: false } });
    expect(en.wrapper.find('[data-testid="people-seats"]').text()).toBe('1 person');
  });

  it('every place taken: why, and «Upgrade plan» on the web', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL, members_url: MEMBERS_URL });
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: { known: true, used: 3, limit: 3, full: true } });
    const full = m.wrapper.get('[data-testid="people-full"]');
    expect(full.text()).toContain('Tu plan tiene todas las plazas ocupadas');
    expect(full.text()).toContain('Quita en erplora.com a alguien que ya no trabaje aquí, o pasa a un plan con más plazas.');
    expect(full.get('a[data-testid="people-upgrade"]').attributes('href')).toBe(PLAN_URL);
  });

  it('every place taken, to an administrator: why, without «Upgrade plan», for only the owner buys', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL, members_url: MEMBERS_URL });
    const m = await open({ session: ADMIN });
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: { known: true, used: 3, limit: 3, full: true } });
    const full = m.wrapper.get('[data-testid="people-full"]');
    expect(full.text()).toContain('Every place of your plan is taken');
    expect(full.find('[data-testid="people-upgrade"]').exists()).toBe(false);
  });

  it('its «Upgrade plan» goes with the pass, already signed in on erplora.com', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL, members_url: MEMBERS_URL });
    const m = await open({ onApi: () => Response.json({ url: SIGNED }) });
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: { known: true, used: 3, limit: 3, full: true } });

    expect(await followPass(m, m.wrapper.get('a[data-testid="people-upgrade"]').element)).toEqual({ next: 'plan', to: SIGNED });
  });

  it('its «Upgrade plan» is the platform’s PlanUpgradeLink to this business’s plan page, not a copy of its own', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL, members_url: MEMBERS_URL });
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: { known: true, used: 3, limit: 3, full: true } });
    expect(placedUpgrade(m.wrapper.get('[data-testid="people-full"]'))).toEqual({
      url: PLAN_URL,
      testid: 'people-upgrade',
      says: 'Mejorar plan',
    });
  });

  it('when the pass cannot be signed, its «Upgrade plan» opens the plan page as usual', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL, members_url: MEMBERS_URL });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const m = await open({ onApi: passRefused });
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: { known: true, used: 3, limit: 3, full: true } });

    expect(await followPass(m, m.wrapper.get('a[data-testid="people-upgrade"]').element)).toEqual({ next: 'plan', to: PLAN_URL });
    error.mockRestore();
  });

  it('«Upgrade plan» sells: never on the app surfaces', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL, members_url: MEMBERS_URL });
    applySurface('mobile');
    const m = await open();
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: { known: true, used: 3, limit: 3, full: true } });
    expect(m.wrapper.find('[data-testid="people-full"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-testid="people-upgrade"]').exists()).toBe(false);
  });

  it('inviting is on erplora.com: who runs the business opens its «Members» in a new tab', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL, members_url: MEMBERS_URL });
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: SEATS });
    const invite = m.wrapper.get('a[data-testid="people-invite"]');
    expect(invite.text()).toContain('Invitar en erplora.com');
    expect([invite.attributes('href'), invite.attributes('target'), invite.attributes('rel')]).toEqual([MEMBERS_URL, '_blank', 'noopener']);
    expect(m.wrapper.text()).toContain('Las personas se invitan, se les cambia el rol y se quitan en erplora.com');
  });

  // The installed app's webview opens nothing on a `_blank` link.
  it('in the installed app, inviting opens «Members» in the system browser, and in a browser the link opens its tab', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL, members_url: MEMBERS_URL });
    const browser = await open();
    await browser.result(browser.call, 'base.person.list', { people: PEOPLE, seats: SEATS });
    expect(tap(browser.wrapper.get('[data-testid="people-invite"]').element).defaultPrevented).toBe(false);
    browser.wrapper.unmount();

    const invoke = installedApp('direct');
    const m = await open();
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: SEATS });
    await flush();
    const click = tap(m.wrapper.get('[data-testid="people-invite"]').element);
    await flush();
    expect(click.defaultPrevented).toBe(true);
    expect(invoke).toHaveBeenCalledWith('open_external_url', { url: MEMBERS_URL });
  });

  it('the Google Play copy has no way to erplora.com’s panel: only where it is done', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL, members_url: MEMBERS_URL });
    installedApp('play');
    const m = await open();
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: SEATS });
    await flush();
    expect(m.wrapper.find('[data-testid="people-invite"]').exists()).toBe(false);
    expect(m.wrapper.text()).toContain('People are invited, given a role and removed on erplora.com');
  });

  it('without erplora.com’s address (a session opened with a PIN) there is no link, only where it is done', async () => {
    embed({ name: 'Bar', plan_url: '', members_url: '' });
    const m = await open();
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: SEATS });
    expect(m.wrapper.find('[data-testid="people-invite"]').exists()).toBe(false);
    expect(m.wrapper.text()).toContain('People are invited, given a role and removed on erplora.com');
  });

  it('who runs the business opens a person’s page from their row', async () => {
    const m = await open();
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: SEATS });
    await m.wrapper.findAll('[data-testid="people-row"]')[1].trigger('click');
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/employees/saas:3');
  });

  it('anyone else sees the list, without opening a person nor inviting', async () => {
    embed({ name: 'Bar', plan_url: PLAN_URL, members_url: MEMBERS_URL });
    const m = await open({ session: EMPLOYEE });
    await m.result(m.call, 'base.person.list', { people: PEOPLE.map((p) => ({ ...p, email: null })), seats: SEATS });
    await m.wrapper.findAll('[data-testid="people-row"]')[1].trigger('click');
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/employees');
    expect(m.wrapper.find('[data-testid="people-invite"]').exists()).toBe(false);
  });

  it('the «Email» column is for whoever sees the team’s contact details, even without running the business', async () => {
    const manager = { ...EMPLOYEE, permissions: ['base.view_home', 'base.view_team_contact'] };
    const m = await open({ session: manager });
    await m.result(m.call, 'base.person.list', { people: PEOPLE, seats: SEATS });
    expect(m.wrapper.text()).toContain('Email');
    expect(m.wrapper.findAll('[data-testid="people-row"]')[1].text()).toContain('eva@example.com');
  });

  it('without it there is no «Email» column, not even for who runs the business', async () => {
    const m = await open();
    await m.result(m.call, 'base.person.list', { people: PEOPLE.map((p) => ({ ...p, email: null })), seats: SEATS });
    expect(m.wrapper.text()).not.toContain('Email');
  });

  it('a list that cannot be read says so with «Retry», never «nobody»', async () => {
    const m = await open();
    m.call.push(errorFrame(subId(m.client, 'base.person.list'), 'server_error'));
    await flush();
    expect(m.wrapper.text()).toContain('The people of this business could not be loaded.');
    expect(m.wrapper.find('[data-testid="people-row"]').exists()).toBe(false);
  });

  it('without the connection before the people arrive, it says «Reconnecting…» and keeps loading (hub#5499)', async () => {
    const m = await open();
    await expectReconnectingWhileTheTableLoads(m, { op: 'base.person.list', data: { people: PEOPLE, seats: SEATS } });
    expect(m.wrapper.text()).toContain('Eva Gil');
  });

  it('when the server answers the connection with an error before the people arrive, it says they could not be loaded, with Retry', async () => {
    const m = await mountBase(PeopleList, { path: '/employees', routes: ['/employees', '/employees/:person'] });
    m.net.refuseLive(() => new Response('Service unavailable', { status: 503 }));
    await m.clock.advance(150);
    await flush();
    expect(m.wrapper.text()).toContain('The people of this business could not be loaded.');
    expect(m.wrapper.find('[data-testid="people-retry"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-testid="people-loading"]').exists()).toBe(false);
  });
});

describe('PeopleList: the query of the list', () => {
  it('hands its table the people with the search on screen, for «Download» and «Analyze» (BASE-F138)', async () => {
    const m = await open();
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'base.person.list', params: {} });
    m.wrapper.findComponent({ name: 'DataTable' }).vm.$emit('update:search', ' ana ');
    await m.wrapper.vm.$nextTick();
    expect(listQueryOf(m.wrapper)).toEqual({ operation: 'base.person.list', params: { search: 'ana' } });
  });
});

describe('PeopleList: what «Download» writes', () => {
  it('each role and whether they entered in words, as the list says them', async () => {
    const m = await open();
    const columns = m.wrapper.findComponent({ name: 'DataTable' }).props('columns') as { key: string; label: string; exportKey?: string; exportOptions?: { value: string; label: string }[] }[];
    // The role the row shows is already in words: the server's, the business's own by its name.
    const role = columns.find((column) => column.label === 'Role');
    expect(role?.exportKey ?? role?.key).toBe('role_name');
    expect(role?.exportOptions).toBeUndefined();
    expect(columns.find((column) => column.key === 'entered')?.exportOptions).toEqual([
      { value: 'true', label: 'Active' },
      { value: 'false', label: 'Not in yet' },
    ]);
  });

  it('names the file after its tab, «Staff», not after Employees', async () => {
    const m = await open();
    expect(m.wrapper.findComponent({ name: 'DataTable' }).props('title')).toBe('Staff');
  });
});
