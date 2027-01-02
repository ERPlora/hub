// The menus' page a customer opens without a session (`/p/<slug>/menu`, COMBO-F17): the business's logo and name with
// «Our menus», then each published menu the till offers now with its photo, its closed price in the business's money,
// and each course with what can be picked, its supplement and its allergens; read through base's public door for the
// business's slug, never the team's API. Without a published menu it is a page that does not exist. With more than one
// menu, a tab per menu shows one at a time, and the address names the one open (`?menu=`) so that a link or a QR opens
// it; while the business publishes its website, the page wears the website's look, bar and footer.
import { ViewTabs } from '@erplora/ui/components';
import { ApiError } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { type Component, computed } from 'vue';

import { click, ionValue, mountInShell, overBase, settle } from '../__tests__/mount-combo';
import { PUBLIC_MENU, text } from '../__tests__/public-menu';
import PublicSitePage from '../../../../base/frontend/components/PublicSitePage.vue';
import { LOOK } from '../../../../base/frontend/__tests__/public-look';
import type { PublicLook } from '../../../../base/frontend/lib/public-look';
import PublicMenuCard from '../components/PublicMenuCard.vue';
import { openDoor } from '../lib/door';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { PublicPageOut } from '../../../../frontend/generated/operation-types/combo';
import PublicMenuPage from './PublicMenuPage.vue';

vi.mock('../lib/door', () => ({ openDoor: vi.fn() }));

const VISITOR: SessionMe = { user: null, permissions: [], menu: [], apps: [], language: 'en' };
const PAGE: PublicPageOut = { business_name: 'Bar Pepe', logo_url: '/p/media/bar-pepe/logo.webp', menus: [PUBLIC_MENU] };
const KIDS = { ...PUBLIC_MENU, id: 'm2', name: 'Kids menu' };
const HOUSE = { ...PUBLIC_MENU, id: 'm3', name: 'House menu' };
const THREE: PublicPageOut = { ...PAGE, menus: [PUBLIC_MENU, KIDS, HOUSE] };

/** The look of the business's published website the page's HTML carries; `null` without one. */
let worn: PublicLook | null = null;

/** The business's door: each call answers the next of `answers` (the last repeats); a refusal is thrown. */
function door(...answers: (PublicPageOut | ApiError)[]) {
  const call = vi.fn(async () => {
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    if (answer instanceof ApiError) throw answer;
    return answer;
  });
  vi.mocked(openDoor).mockReturnValue({
    api: { call },
    money: computed(() => ({ currency: 'EUR', decimals: 2 })),
    look: worn,
  } as never);
  return call;
}

const tabsOf = (s: Awaited<ReturnType<typeof open>>) => s.wrapper.findComponent(ViewTabs as unknown as Component);
const shownMenus = (s: Awaited<ReturnType<typeof open>>) => s.wrapper.findAllComponents(PublicMenuCard).map((card) => card.props('menu').id);

async function open(locale: 'en' | 'es' = 'en', path = '/p/bar-pepe/menu') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/p/:slug/menu', component: { template: '<div />' }, meta: { auth: false, chrome: false } }],
  });
  const m = await mountInShell(
    PublicMenuPage,
    { locale, session: VISITOR },
    { path, session: VISITOR, router, messages: overBase(en, es), inDocFrom: 'component' },
  );
  await settle();
  await settle();
  return m;
}

afterEach(() => {
  vi.mocked(openDoor).mockReset();
  worn = null;
});

describe('PublicMenuPage', () => {
  it('reads the published menus through the business’s door, never the team’s API nor its live stream', async () => {
    const call = door(PAGE);
    const s = await open();
    expect(vi.mocked(openDoor).mock.calls.map(([, slug]) => slug)).toEqual(['bar-pepe']);
    expect(call.mock.calls).toEqual([['combo.public.menu', {}]]);
    expect(s.sent()).toEqual([]);
    expect(s.client.stream.subscriptions('combo.combo.get')).toEqual([]);
  });

  it('shows whose page it is and a card per menu, in the business’s money', async () => {
    door(PAGE);
    const s = await open();
    expect(text(s.inDoc('combo-door-business-name'))).toBe('Bar Pepe');
    expect(s.inDoc('combo-door-business-logo')?.getAttribute('src')).toBe('/p/media/bar-pepe/logo.webp');
    expect(text(s.inDoc('combo-door-title'))).toBe('Our menus');
    const cards = s.wrapper.findAllComponents(PublicMenuCard);
    expect(cards.map((card) => [card.props('menu').id, card.props('money')])).toEqual([['m1', { currency: 'EUR', decimals: 2 }]]);
  });

  it('says it is loading until the door answers', async () => {
    door(PAGE);
    vi.mocked(openDoor).mockReturnValue({
      api: { call: vi.fn(() => new Promise(() => undefined)) },
      money: computed(() => undefined),
      look: null,
    } as never);
    const s = await open();
    expect(text(s.inDoc('combo-door-loading'))).toBe('Loading the menus…');
  });

  it('without a published menu it is a page that does not exist', async () => {
    door(new ApiError(404, 'not_found', 'This page does not exist.'));
    const s = await open();
    expect(text(s.inDoc('combo-door-not-found'))).toContain('This page does not exist');
    expect(s.inDoc('combo-door-business-name')).toBeNull();
    expect(s.inDoc('combo-door-retry')).toBeNull();
  });

  it('with menus published but none on sale now it says so', async () => {
    door({ ...PAGE, menus: [] });
    const s = await open();
    expect(text(s.inDoc('combo-door-business-name'))).toBe('Bar Pepe');
    expect(text(s.inDoc('combo-door-empty'))).toContain('No menu is on sale right now.');
  });

  it('a failed read says why and tries again', async () => {
    const call = door(new ApiError(503, 'base.hub_busy', 'The business is busy.'), PAGE);
    const s = await open();
    expect(text(s.inDoc('combo-door-error'))).toContain('The menus could not be loaded.');
    expect(text(s.inDoc('combo-door-error'))).toContain('The business is busy.');
    await click(s.inDoc('combo-door-retry') as HTMLElement);
    await settle();
    expect(call).toHaveBeenCalledTimes(2);
    expect(s.inDoc('combo-door-menu-m1')).not.toBeNull();
  });

  it('speaks the visitor’s Spanish', async () => {
    door(PAGE);
    const s = await open('es');
    expect(text(s.inDoc('combo-door-title'))).toBe('Nuestros menús');
  });
});

describe('PublicMenuPage with more than one menu', () => {
  it('has a tab per menu, in their order, and shows the first', async () => {
    door(THREE);
    const s = await open();
    expect(tabsOf(s).props()).toMatchObject({
      views: [
        { id: 'm1', label: 'Menu of the day' },
        { id: 'm2', label: 'Kids menu' },
        { id: 'm3', label: 'House menu' },
      ],
      label: 'Menus',
      testid: 'combo-door-tabs',
      modelValue: 'm1',
    });
    expect(shownMenus(s)).toEqual(['m1']);
    expect(s.router.currentRoute.value.query).toEqual({});
  });

  it('a tab shows its menu alone and the address names it, for a link or a QR', async () => {
    door(THREE);
    const s = await open();
    await ionValue(s.inDoc('combo-door-tabs'), 'm2');
    await settle();
    expect(shownMenus(s)).toEqual(['m2']);
    expect(s.router.currentRoute.value.query).toEqual({ menu: 'm2' });
    await ionValue(s.inDoc('combo-door-tabs'), 'm1');
    await settle();
    expect(shownMenus(s)).toEqual(['m1']);
    expect(s.router.currentRoute.value.query).toEqual({});
  });

  it('the address opens the menu it names; an unknown one opens the first', async () => {
    door(THREE);
    expect(shownMenus(await open('en', '/p/bar-pepe/menu?menu=m3'))).toEqual(['m3']);
    door(THREE);
    expect(shownMenus(await open('en', '/p/bar-pepe/menu?menu=gone'))).toEqual(['m1']);
  });

  it('names the tabs’ strip in the visitor’s Spanish', async () => {
    door(THREE);
    expect(tabsOf(await open('es')).props()).toMatchObject({ label: 'Menús' });
  });

  it('with a single menu there are no tabs', async () => {
    door(PAGE);
    const s = await open();
    expect(s.inDoc('combo-door-tabs')).toBeNull();
    expect(shownMenus(s)).toEqual(['m1']);
  });
});

describe('PublicMenuPage in the look of the business’s website', () => {
  it('without a published website it wears the app’s look, with the business’s logo and name', async () => {
    door(PAGE);
    const s = await open();
    expect(s.wrapper.findComponent(PublicSitePage).props('look')).toBeNull();
    expect(text(s.inDoc('combo-door-business-name'))).toBe('Bar Pepe');
  });

  it('wears the website’s look, whose bar already says whose page it is', async () => {
    worn = LOOK;
    door(THREE);
    const s = await open();
    expect(s.wrapper.findComponent(PublicSitePage).props('look')).toEqual(LOOK);
    expect(s.inDoc('combo-door-site-bar')).not.toBeNull();
    expect([s.inDoc('combo-door-business-name'), s.inDoc('combo-door-business-logo')]).toEqual([null, null]);
    expect(text(s.inDoc('combo-door-title'))).toBe('Our menus');
    expect(s.inDoc('combo-door-tabs')).not.toBeNull();
  });

  it('wears the website’s bar while the menus load', async () => {
    worn = LOOK;
    door(PAGE);
    vi.mocked(openDoor).mockReturnValue({
      api: { call: vi.fn(() => new Promise(() => undefined)) },
      money: computed(() => undefined),
      look: LOOK,
    } as never);
    const s = await open();
    expect(s.inDoc('combo-door-site-bar')).not.toBeNull();
    expect(text(s.inDoc('combo-door-loading'))).toBe('Loading the menus…');
  });
});
