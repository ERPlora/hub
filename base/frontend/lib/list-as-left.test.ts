import { afterEach, describe, expect, it, vi } from 'vitest';

import { browserAt } from '../__tests__/browser-history';
import { goBackToList, listAsLeft } from './list-as-left';

const LIST = '/expense/expenses';
const noState = { state: null };

/** The browser's own list of entries (the Navigation API), the last one on view; `earlier`: how many of the first ones
 *  belong to an earlier load of the page. */
function entries(paths: string[], earlier = 0) {
  return {
    entries: () => paths.map((path, index) => ({ url: `http://a.localhost${path}`, sameDocument: index >= earlier })),
    currentEntry: { index: paths.length - 1 },
  };
}

describe('listAsLeft', () => {
  it('is one entry down for a record opened from its list, with the address the list had', () => {
    expect(listAsLeft(LIST, { history: noState, navigation: entries(['/', `${LIST}?period=all&status=to_review`, `${LIST}/e1`]) })).toEqual({
      address: `${LIST}?period=all&status=to_review`,
      steps: 1,
    });
  });

  it('goes past the records the arrows of a queue opened over the list', () => {
    const navigation = entries([`${LIST}?status=to_review`, `${LIST}/e1`, `${LIST}/e2`, `${LIST}/e3`]);
    expect(listAsLeft(LIST, { history: noState, navigation })).toEqual({ address: `${LIST}?status=to_review`, steps: 3 });
  });

  it('is the entry of the list nearest to the record, the one on view when it opened', () => {
    expect(listAsLeft(LIST, { history: noState, navigation: entries([LIST, `${LIST}?status=to_review`, `${LIST}/e1`]) })).toEqual({
      address: `${LIST}?status=to_review`,
      steps: 1,
    });
  });

  it('left in an earlier load of the page (the record reloaded), is only the address of the list', () => {
    expect(listAsLeft(LIST, { history: noState, navigation: entries([`${LIST}?search=ana`, `${LIST}/e1`], 1) })).toEqual({ address: `${LIST}?search=ana` });
  });

  it('is none when another screen is between the list and the record, or nothing of the list is below it', () => {
    expect(listAsLeft(LIST, { history: noState, navigation: entries([LIST, '/expense/suppliers', `${LIST}/e1`]) })).toBeUndefined();
    expect(listAsLeft(LIST, { history: noState, navigation: entries(['/expense/dashboard', `${LIST}/e1`]) })).toBeUndefined();
    expect(listAsLeft(LIST, { history: noState, navigation: entries([`${LIST}/e1`]) })).toBeUndefined();
  });

  it('without the browser’s list of entries, is the address of the entry right below when it is the list', () => {
    expect(listAsLeft(LIST, { history: { state: { back: `${LIST}?period=all` } } })).toEqual({ address: `${LIST}?period=all` });
    expect(listAsLeft(LIST, { history: { state: { back: '/expense/dashboard' } } })).toBeUndefined();
    expect(listAsLeft(LIST, { history: { state: { back: null } } })).toBeUndefined();
    expect(listAsLeft(LIST, { history: noState })).toBeUndefined();
  });
});

describe('goBackToList', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('goes to the list as it was left: its search, filters and page', async () => {
    const { router } = await browserAt('/pricing/lists?search=vip&active=yes&page=2', '/pricing/lists/l1');
    await goBackToList(router, '/pricing/lists');
    expect(router.currentRoute.value.fullPath).toBe('/pricing/lists?search=vip&active=yes&page=2');
  });

  it('left in this same load of the page, steps back onto it: the Back that follows leaves the list', async () => {
    const addresses = ['/pricing', '/pricing/lists?search=vip', '/pricing/lists/l1'];
    const { router } = await browserAt(...addresses);
    vi.stubGlobal('navigation', entries(addresses));
    await goBackToList(router, '/pricing/lists');
    expect(router.currentRoute.value.fullPath).toBe('/pricing/lists?search=vip');
    window.history.back();
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/pricing'));
  });

  it('opened from another screen, goes to the list at its own address', async () => {
    const { router } = await browserAt('/pricing/rules?search=vip', '/pricing/lists/l1');
    await goBackToList(router, '/pricing/lists');
    expect(router.currentRoute.value.fullPath).toBe('/pricing/lists');
  });
});
