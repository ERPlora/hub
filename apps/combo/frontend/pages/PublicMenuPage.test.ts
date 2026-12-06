// The menus' page a customer opens without a session (`/p/<slug>/menu`, COMBO-F17): the business's logo and name with
// «Our menus», then each published menu the till offers now with its photo, its closed price in the business's money,
// and each course with what can be picked, its supplement and its allergens; read through base's public door for the
// business's slug, never the team's API. Without a published menu it is a page that does not exist.
import { ApiError } from '@erplora/ui/sdk';
import type { SessionMe } from '@erplora/ui/shell';
import { createMemoryHistory, createRouter } from 'vue-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computed } from 'vue';

import { click, mountInShell, overBase, settle } from '../__tests__/mount-combo';
import { PUBLIC_MENU, text } from '../__tests__/public-menu';
import PublicMenuCard from '../components/PublicMenuCard.vue';
import { openDoor } from '../lib/door';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { PublicPageOut } from '../operations-public';
import PublicMenuPage from './PublicMenuPage.vue';

vi.mock('../lib/door', () => ({ openDoor: vi.fn() }));

const VISITOR: SessionMe = { user: null, permissions: [], menu: [], apps: [], language: 'en' };
const PAGE: PublicPageOut = { business_name: 'Bar Pepe', logo_url: '/p/media/bar-pepe/logo.webp', menus: [PUBLIC_MENU] };

/** The business's door: each call answers the next of `answers` (the last repeats); a refusal is thrown. */
function door(...answers: (PublicPageOut | ApiError)[]) {
  const call = vi.fn(async () => {
    const answer = answers.length > 1 ? answers.shift() : answers[0];
    if (answer instanceof ApiError) throw answer;
    return answer;
  });
  vi.mocked(openDoor).mockReturnValue({ api: { call }, money: computed(() => ({ currency: 'EUR', decimals: 2 })) } as never);
  return call;
}

async function open(locale: 'en' | 'es' = 'en') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/p/:slug/menu', component: { template: '<div />' }, meta: { auth: false, chrome: false } }],
  });
  const m = await mountInShell(
    PublicMenuPage,
    { locale, session: VISITOR },
    { path: '/p/bar-pepe/menu', session: VISITOR, router, messages: overBase(en, es), inDocFrom: 'component' },
  );
  await settle();
  await settle();
  return m;
}

afterEach(() => {
  vi.mocked(openDoor).mockReset();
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
