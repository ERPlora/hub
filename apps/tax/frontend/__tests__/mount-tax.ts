// Test helper of the tax app's pages and components: `mountInShell` with its catalogues, the tax categories and its
// people.
import { downloadList } from '@erplora/ui/testing/data-table';

import { filtersSaid } from '../../../../base/frontend/__tests__/list-download';
import { appMount, signedIn } from '../../../../base/frontend/__tests__/mount-app';
import { flush, overBase } from '../../../../base/frontend/__tests__/mount-in-shell';
import en from '../locale/en.json';
import es from '../locale/es.json';

/** Owner, admin or manager: `tax.*` (apps.py `role_permissions`). */
export const MANAGER = signedIn('tax', ['tax.view', 'tax.manage']);

/** An employee only views and calculates. */
export const EMPLOYEE = signedIn('tax', ['tax.view']);

export const mountTax = appMount({ path: '/tax/categories', session: MANAGER, messages: overBase(en, es), inDocFrom: 'component' });

/** What the heading of the PDF of the mounted list says once `status` is picked in the selector beside its table. */
export async function saidWithStatus(screen: Awaited<ReturnType<typeof mountTax>>, selector: string, status: string): Promise<string[]> {
  screen.find(selector).element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: status } }));
  await flush();
  return filtersSaid(await downloadList(screen.wrapper, 'pdf'));
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
