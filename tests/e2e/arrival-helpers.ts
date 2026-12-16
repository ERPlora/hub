// The card of a new notice (the action center's arrival) brought on any screen by a spec: the page's action center
// listens to a source of the spec's own, whose notices the spec changes, so that a card comes without the business
// having anything new to tell. Held still while the spec reads it, as the mouse resting on it holds it, and gone as its
// notice is solved, without flying to the bell.
import { expect, type Page } from '@playwright/test';

import { arrivalCard } from './action-center';

/** The URLs of the modules the page runs (`shellUrl`, `vueUrl`): the shell's action center and the Vue it watches with. */
export interface ShellModules {
  shell: string;
  vue: string;
}

/** The card of an order ahead waiting, as Online orders gives it. */
const ORDER_WAITING = {
  severity: 'warning',
  icon: 'ion:receipt-outline',
  label: '1 pedido por aceptar',
  title: '1 pedido por aceptar',
  body: 'Espera un encargo para recoger o a domicilio: acéptalo o recházalo.',
  action: { label: 'Ver los pedidos', to: '/online_order/orders' },
};

interface SpecNotices {
  e2eNotices?: { value: object[] };
  e2eArrivals?: number;
}

/** A new notice from the spec's source, connected the first time; whether it came as a card (a screen may hold new
 *  cards back, as the checkout does). */
async function noticeInPage({ modules, notice }: { modules: ShellModules; notice: object }): Promise<boolean> {
  const ui = (await import(modules.shell)) as {
    connectActionCenter: (source: object) => () => void;
    useActionCenter: () => { arrival: { value: unknown } };
  };
  const { shallowRef } = (await import(modules.vue)) as { shallowRef: <T>(value: T) => { value: T } };
  const spec = window as unknown as SpecNotices;
  if (!spec.e2eNotices) {
    spec.e2eNotices = shallowRef<object[]>([]);
    ui.connectActionCenter({ notices: spec.e2eNotices, failed: shallowRef(false) });
  }
  spec.e2eArrivals = (spec.e2eArrivals ?? 0) + 1;
  spec.e2eNotices.value = [{ ...notice, id: `e2e.arrival.${spec.e2eArrivals}` }];
  return ui.useActionCenter().arrival.value !== undefined;
}

/** The card of a new order on the screen on view, held still; false when the screen holds new cards back. */
export async function arrivalShown(page: Page, modules: ShellModules): Promise<boolean> {
  if (!(await page.evaluate(noticeInPage, { modules, notice: ORDER_WAITING }))) return false;
  const card = arrivalCard(page);
  await expect(card).toBeVisible();
  // A mouse coming over it, as both kinds of events say it.
  await card.dispatchEvent('pointerenter', { pointerType: 'mouse' });
  await card.dispatchEvent('mouseenter');
  return true;
}

/** The card let go and gone, as its notice is solved. */
export async function arrivalGone(page: Page): Promise<void> {
  const card = arrivalCard(page);
  await card.dispatchEvent('pointerleave', { pointerType: 'mouse' });
  await card.dispatchEvent('mouseleave');
  await page.evaluate(() => {
    const spec = window as unknown as SpecNotices;
    if (spec.e2eNotices) spec.e2eNotices.value = [];
  });
  await expect(card).toHaveCount(0);
}
