import { ApiError } from '@erplora/ui/sdk';
import { applySurface } from '@erplora/ui/shell';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { flush, mountBase } from '../__tests__/mount-base';
import type { AccessDoorOut } from '../../../frontend/generated/operation-types/base';
import LoginPage from './LoginPage.vue';

const access = vi.hoisted(() => ({ enterWith: vi.fn(), leaveTo: vi.fn() }));
vi.mock('../lib/access', async (original) => ({ ...(await original<typeof import('../lib/access')>()), ...access }));
const door = vi.hoisted(() => ({ doorRequest: vi.fn() }));
vi.mock('../lib/door-request', () => door);

const ANA = { id: 'c-ana', name: 'Ana López', initials: 'AL', pin_length: 4 };
const BEA = { id: 'c-bea', name: 'Bea', initials: 'B', pin_length: 4 };
const PIN_DOOR: AccessDoorOut = { pin: true, people: [ANA, BEA], wait: 0, plan_url: 'https://erplora.example/store/plans' };
const NO_PIN: AccessDoorOut = { ...PIN_DOOR, pin: false, people: [] };

function answering(...doors: (AccessDoorOut | Response)[]) {
  let call = 0;
  return () => {
    const next = doors[Math.min(call++, doors.length - 1)];
    return next instanceof Response ? next : Response.json(next);
  };
}

async function login(doors: (AccessDoorOut | Response)[], path = '/login?next=%2Fsale%2Fpos', locale: 'en' | 'es' = 'en') {
  const mounted = await mountBase(LoginPage, { path, routes: ['/login'], session: null, status: 'live', onApi: answering(...doors), locale });
  await flush();
  const press = async (digits: string) => {
    for (const digit of digits) await mounted.wrapper.get(`[data-testid="pinpad-key-${digit}"]`).trigger('click');
    await flush();
  };
  const doorCalls = () => mounted.net.api.filter((call) => call.url.startsWith('/api/access/door')).length;
  return { ...mounted, press, doorCalls };
}

beforeEach(() => {
  access.enterWith.mockReset();
  access.leaveTo.mockReset();
  door.doorRequest.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = '';
});

describe('LoginPage — the PIN pad of a shared till', () => {
  it('opens on «PIN» with the faces and the badge hint, and «Account» beside it', async () => {
    const { wrapper } = await login([PIN_DOOR]);
    expect(wrapper.get('[data-testid="access-heading"]').text()).toBe('Enter your business');
    expect(wrapper.find('[data-testid="access-tabs"]').exists()).toBe(true);
    expect(wrapper.get('[data-testid="access-pin-title"]').text()).toBe('Enter your PIN');
    expect(wrapper.get('[data-testid="access-badge-hint"]').text()).toBe('…or pass your badge: no need to choose your name first.');
    expect(wrapper.find('[data-testid="access-logo"]').exists()).toBe(true);
    expect(wrapper.findAll('[data-testid="pin-face"]')).toHaveLength(2);
    expect(wrapper.get('[data-testid="access-footer"]').text()).toBe('ERPlora · trusted device');
  });

  it('the theme switch is its moon alone, with its name as the title on hover', async () => {
    const { wrapper } = await login([PIN_DOOR]);
    const theme = wrapper.get('[data-testid="access-theme"]');
    expect(theme.text()).toBe('');
    expect(theme.attributes('title')).toBeDefined();
    expect(theme.attributes('title')).toBe(theme.attributes('aria-label'));
  });

  it('a right PIN enters as that person and goes where they were going, with a full load', async () => {
    access.enterWith.mockResolvedValue('/sale/pos');
    const { wrapper, press } = await login([PIN_DOOR]);
    await wrapper.findAll('[data-testid="pin-face"]')[0].trigger('click');
    await press('4826');
    expect(access.enterWith).toHaveBeenCalledWith('/auth/pin', { person: 'c-ana', pin: '4826', next: '/sale/pos' });
    expect(access.leaveTo).toHaveBeenCalledWith('/sale/pos');
  });

  it('a PIN kept after the business changed its length enters at its own last digit', async () => {
    access.enterWith.mockResolvedValue('/sale/pos');
    const { wrapper, press } = await login([{ ...PIN_DOOR, people: [ANA, { ...BEA, pin_length: 6 }] }]);
    await wrapper.findAll('[data-testid="pin-face"]')[1].trigger('click');
    expect(wrapper.findAll('[data-testid="pinpad-dot"]')).toHaveLength(6);
    await press('907113');
    expect(access.enterWith).toHaveBeenCalledWith('/auth/pin', { person: 'c-bea', pin: '907113', next: '/sale/pos' });
  });

  it('a wrong PIN says so under the circles and reads the faces again (someone may have left)', async () => {
    access.enterWith.mockRejectedValue(new ApiError(401, 'base.pin_incorrect', 'Wrong PIN.'));
    const { wrapper, press, doorCalls } = await login([PIN_DOOR, { ...PIN_DOOR, people: [ANA] }]);
    await wrapper.findAll('[data-testid="pin-face"]')[1].trigger('click');
    await press('0000');
    expect(access.leaveTo).not.toHaveBeenCalled();
    expect(doorCalls()).toBe(2);
    expect(wrapper.text()).toContain('Wrong PIN.');
    expect(wrapper.get('[data-testid="pinpad"]').attributes('aria-label')).toBe('PIN of Ana López');
  });

  it('a network failure is the page’s own sentence, never a silent nothing', async () => {
    access.enterWith.mockRejectedValue(new TypeError('Failed to fetch'));
    const { wrapper, press } = await login([{ ...PIN_DOOR, people: [ANA] }]);
    await press('4826');
    expect(wrapper.get('[data-testid="pinpad-error"]').text()).toBe('Could not enter. Check the connection and try again.');
  });

  it('a badge burst enters as its owner, with no face chosen', async () => {
    access.enterWith.mockResolvedValue('/sale/pos');
    await login([PIN_DOOR]);
    for (const key of [...'0012345678', 'Enter']) document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await flush();
    expect(access.enterWith).toHaveBeenCalledWith('/auth/badge', { badge: '0012345678', next: '/sale/pos' });
    expect(access.leaveTo).toHaveBeenCalledWith('/sale/pos');
  });

  it('on «Account» a badge reads nothing: only the PIN pad listens for one', async () => {
    const { wrapper } = await login([PIN_DOOR]);
    await wrapper.get('[data-testid="access-tab-account"]').trigger('click');
    await flush();
    for (const key of [...'0012345678', 'Enter']) document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    await flush();
    expect(access.enterWith).not.toHaveBeenCalled();
  });

  it('an address that tried too many PINs hears how long to wait, and «Account» stays', async () => {
    const { wrapper } = await login([{ ...PIN_DOOR, people: [], wait: 170 }]);
    expect(wrapper.get('[data-testid="access-wait"]').text()).toBe('Too many wrong attempts. Wait 3 min and try again.');
    expect(wrapper.find('[data-testid="pin-face"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="access-tabs"]').exists()).toBe(true);
  });

  it('reads the faces again every minute and when the till comes back to the screen', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    const { doorCalls } = await login([PIN_DOOR]);
    expect(doorCalls()).toBe(1);
    vi.advanceTimersByTime(60_000);
    await flush();
    expect(doorCalls()).toBe(2);
    window.dispatchEvent(new Event('focus'));
    await flush();
    expect(doorCalls()).toBe(3);
  });
});

describe('LoginPage — a link with a fragment', () => {
  it('a right PIN goes back to the tab the link named', async () => {
    access.enterWith.mockResolvedValue('/settings#data');
    const { wrapper, press } = await login([PIN_DOOR], '/login?next=%2Fsettings#data');
    await wrapper.findAll('[data-testid="pin-face"]')[0].trigger('click');
    await press('4826');
    expect(access.enterWith).toHaveBeenCalledWith('/auth/pin', { person: 'c-ana', pin: '4826', next: '/settings#data' });
  });

  it('«Enter with your account» takes the fragment to erplora.com and back', async () => {
    const { wrapper } = await login([NO_PIN], '/login?next=%2Fsettings#data');
    await wrapper.get('[data-testid="access-account"]').trigger('click');
    expect(access.leaveTo).toHaveBeenCalledWith('/auth/login?account=1&next=%2Fsettings%23data');
  });
});

describe('LoginPage — the account', () => {
  it('without a PIN pad, only «Enter with your account», to erplora.com’s sign-in for this hub', async () => {
    const { wrapper } = await login([NO_PIN]);
    expect(wrapper.find('[data-testid="access-tabs"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="pinpad"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="access-footer"]').text()).toBe('ERPlora · secure connection');
    await wrapper.get('[data-testid="access-account"]').trigger('click');
    expect(access.leaveTo).toHaveBeenCalledWith('/auth/login?account=1&next=%2Fsale%2Fpos');
  });

  it('«Account» on a till leads there too', async () => {
    const { wrapper } = await login([PIN_DOOR]);
    await wrapper.get('[data-testid="access-tab-account"]').trigger('click');
    await flush();
    await wrapper.get('[data-testid="access-account"]').trigger('click');
    expect(access.leaveTo).toHaveBeenCalledWith('/auth/login?account=1&next=%2Fsale%2Fpos');
  });

  it('a door that cannot be read leaves the account, and says so', async () => {
    const broken = new Response('{"error":{"code":"x","message":"x"}}', { status: 503 });
    const { wrapper } = await login([broken]);
    expect(wrapper.get('[data-testid="access-door-error"]').text()).toContain('Could not load the PIN pad');
    expect(wrapper.find('[data-testid="access-account"]').exists()).toBe(true);
  });

  it('a `next` of another origin never leaves the hub', async () => {
    const { wrapper } = await login([NO_PIN], '/login?next=%2F%2Fevil.example');
    await wrapper.get('[data-testid="access-account"]').trigger('click');
    expect(access.leaveTo).toHaveBeenCalledWith('/auth/login?account=1&next=%2F');
  });
});

describe('LoginPage — what happened', () => {
  it('the session ended', async () => {
    const { wrapper } = await login([PIN_DOOR], '/login?next=%2F&notice=ended');
    const notice = wrapper.get('[data-testid="access-notice"]');
    expect(notice.text()).toContain('Your session has ended');
    expect(notice.find('[data-testid="access-upgrade"]').exists()).toBe(false);
  });

  it('another device’s entry ended it: why, and «Upgrade plan» to erplora.com', async () => {
    const { wrapper } = await login([NO_PIN], '/login?next=%2F&notice=device_limit');
    const notice = wrapper.get('[data-testid="access-notice"]');
    expect(notice.text()).toContain('Session opened on another device');
    expect(notice.text()).toContain('Your plan covers one device at a time: enter again to use it here.');
    expect(notice.get('[data-testid="access-upgrade"]').attributes('href')).toBe('https://erplora.example/store/plans');
  });

  it('where the plans’ address does not come (ERPlora’s own business has no plan) there is no «Upgrade plan»', async () => {
    const { wrapper } = await login([{ ...NO_PIN, plan_url: '' }], '/login?next=%2F&notice=device_limit');
    const notice = wrapper.get('[data-testid="access-notice"]');
    expect(notice.text()).toContain('Session opened on another device');
    expect(notice.find('[data-testid="access-upgrade"]').exists()).toBe(false);
  });

  // «Upgrade plan» sells, and everything that sells is web only (surface.ts): in the installed app the notice says why
  // without it.
  it('«Upgrade plan» sells: never on the app surfaces, where the notice still says why', async () => {
    applySurface('mobile');
    try {
      const { wrapper } = await login([NO_PIN], '/login?next=%2F&notice=device_limit');
      const notice = wrapper.get('[data-testid="access-notice"]');
      expect(notice.text()).toContain('Your plan covers one device at a time');
      expect(notice.find('[data-testid="access-upgrade"]').exists()).toBe(false);
    } finally {
      applySurface('web');
    }
  });

  // On a short screen (a tablet in landscape, a phone) the pad under a notice would lose its last row, the 0 and erase.
  // The notice says to enter again: the pad's own «Enter your PIN» gives it its room too.
  it.each(['ended', 'device_limit'])('a notice («%s») takes the room of the logo, the badge hint and the pad’s title, not of the pad', async (why) => {
    const { wrapper } = await login([PIN_DOOR], `/login?next=%2F&notice=${why}`);
    expect(wrapper.find('[data-testid="access-notice"]').exists()).toBe(true);
    expect(wrapper.find('[data-testid="access-logo"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="access-badge-hint"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="access-pin-title"]').exists()).toBe(false);
    expect(wrapper.get('[data-testid="access-heading"]').text()).toBe('Enter your business');
    expect(wrapper.findAll('[data-testid="pin-face"]')).toHaveLength(2);
  });

  it('speaks Spanish', async () => {
    const { wrapper } = await login([PIN_DOOR], '/login?next=%2F&notice=ended', 'es');
    expect(wrapper.get('[data-testid="access-heading"]').text()).toBe('Entra en tu negocio');
    expect(wrapper.text()).toContain('Tu sesión ha terminado');
    expect(wrapper.text()).toContain('Elige tu usuario');
  });
});

describe('LoginPage — an entry that would sign another device out (BASE-F57)', () => {
  const TABLET = { name: 'Bar tablet', agent: 'Chrome · Android', last_user: 'Ana', duties: ['Prints on Bar'] };
  const HELD = { held: true, covered: 1, devices: [TABLET], plan_url: 'https://erplora.example/store/plans' };
  const dialog = () => document.querySelector<HTMLElement>('[data-testid="entry-hold"]');

  it('back from erplora.com with the entry held, it asks first, naming the device and what it prints', async () => {
    door.doorRequest.mockResolvedValue(HELD);
    await login([NO_PIN], '/login?entry=held&next=%2Fsale%2Fpos');
    expect(door.doorRequest).toHaveBeenCalledWith({ method: 'GET', path: '/auth/entry' });
    expect(dialog()?.textContent).toContain('Bar tablet, last used by Ana · Prints on Bar');
  });

  it('a right PIN that would sign another device out asks first too', async () => {
    access.enterWith.mockRejectedValue(new ApiError(409, 'base.entry_held', 'Entering here would sign another device of the business out.'));
    door.doorRequest.mockResolvedValue(HELD);
    const { wrapper, press } = await login([PIN_DOOR]);
    await wrapper.findAll('[data-testid="pin-face"]')[0].trigger('click');
    await press('4826');
    expect(dialog()?.textContent).toContain('Another device will be signed out');
    expect(wrapper.text()).not.toContain('Entering here would sign another device of the business out.');
  });

  it('«Cancel» signs nobody out and leaves the Access page as it was', async () => {
    door.doorRequest.mockResolvedValueOnce(HELD).mockResolvedValueOnce({});
    const { router } = await login([NO_PIN], '/login?entry=held&next=%2Fsale%2Fpos');
    document.querySelector<HTMLElement>('[data-testid="entry-hold-cancel"]')!.click();
    await flush();
    expect(door.doorRequest).toHaveBeenLastCalledWith({ method: 'DELETE', path: '/auth/entry' });
    expect(router.currentRoute.value.query).toEqual({ next: '/sale/pos' });
    expect(access.leaveTo).not.toHaveBeenCalled();
  });

  it('«Enter here» enters, with a full load, where the person was going', async () => {
    door.doorRequest.mockResolvedValueOnce(HELD).mockResolvedValueOnce({ next: '/sale/pos' });
    await login([NO_PIN], '/login?entry=held&next=%2Fsale%2Fpos');
    document.querySelector<HTMLElement>('[data-testid="entry-hold-submit"]')!.click();
    await flush();
    expect(access.leaveTo).toHaveBeenCalledWith('/sale/pos');
  });

  it('an entry that waited too long says so on the Access page, which lets the person enter again', async () => {
    door.doorRequest.mockResolvedValue({ held: false });
    const { wrapper } = await login([NO_PIN], '/login?entry=held&next=%2Fsale%2Fpos');
    expect(wrapper.get('[data-testid="access-entry-gone"]').text()).toBe('There is no entry waiting here any more: enter again.');
    expect(wrapper.find('[data-testid="access-logo"]').exists()).toBe(false);
    expect(wrapper.find('[data-testid="access-account"]').exists()).toBe(true);
  });

  it('says it in Spanish too', async () => {
    door.doorRequest.mockResolvedValue({ held: false });
    const { wrapper } = await login([NO_PIN], '/login?entry=held&next=%2Fsale%2Fpos', 'es');
    expect(wrapper.get('[data-testid="access-entry-gone"]').text()).toBe('Aquí ya no hay ninguna entrada pendiente: vuelve a entrar.');
  });
});
