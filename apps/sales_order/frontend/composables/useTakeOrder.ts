// What the new order's screen sends (SALES_ORDER-F02, F05, F06, F10, F12): it saves the order on screen (a new one, or
// the pending one being changed), delivers and invoices it in one step, takes a pending order to change it or an order
// to repeat it, and prices the lines on screen again when another customer is chosen. A refusal keeps the order on
// screen and says why. A delivery whose answer never came goes again with the key of the same attempt, so the server
// answers with the order it had delivered instead of delivering another.
import type { FormModalError } from '@erplora/ui/components';
import { ApiError, type LiveClient, useCommand, useLiveClient } from '@erplora/ui/sdk';
import { ref, shallowRef, watch } from 'vue';

import { attemptAt } from '../../../../base/frontend/lib/attempt';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';

import type { CustomerRow, Payment, Terms } from '../operations';
import type { OrderDraft } from './useOrderDraft';

const said = (failure: unknown) => (failure instanceof Error && failure.message ? failure.message : String(failure));

function refusalOf(error: unknown): FormModalError {
  return error instanceof ApiError ? { code: error.code, message: error.message, status: error.status } : { code: 'client_error', message: said(error), status: 0 };
}

/** What takes an existing order to the screen: a pending one to change it, any one to repeat it. */
function orderLoaders(client: LiveClient, draft: OrderDraft, reprice: () => Promise<void>) {
  async function customerOf(id: string): Promise<CustomerRow | null> {
    const found = await client.api.call('sales_order.order.customers', { customer_id: id });
    return found.rows[0] ?? null;
  }

  /** Takes a pending order to change it, its lines at today's prices: the ones it is saved with. Nothing when it is no
   *  longer `wanted` by the time it arrives. */
  async function change(id: string, wanted: () => boolean = () => true): Promise<void> {
    const order = await client.api.call('sales_order.order.get', { id });
    const customer = await customerOf(order.customer_id);
    if (!customer || !wanted()) return;
    draft.load(order, customer);
    await reprice();
  }

  /** Takes an order's boxes for its customer at today's prices; its number. */
  async function repeat(id: string): Promise<string | null> {
    const order = await client.api.call('sales_order.order.get', { id });
    const customer = await customerOf(order.customer_id);
    if (!customer) return null;
    draft.reset();
    draft.customer.value = customer;
    const usual = await client.api.call('sales_order.order.usual', { customer_id: customer.id });
    draft.repeat(order.lines.map((line) => ({ product_id: line.product_id, boxes: line.boxes })), usual.rows);
    return order.number;
  }

  return { change, repeat };
}

/** The lines on screen priced again for the customer chosen instead, or a pending order's for today, as the order will be
 *  saved; only the answer for the last customer chosen counts. */
function linePrices(client: LiveClient, draft: OrderDraft) {
  const pricing = ref<'ready' | 'loading' | 'error'>('ready');
  const pricingFailure = ref<string | null>(null);
  let asked = 0;

  async function reprice(): Promise<void> {
    const mine = ++asked;
    const customer = draft.customer.value;
    const productIds = draft.items.value.map((item) => item.productId);
    pricingFailure.value = null;
    if (!customer || productIds.length === 0) {
      pricing.value = 'ready';
      return;
    }
    pricing.value = 'loading';
    try {
      const found = await client.api.call('sales_order.order.prices', { customer_id: customer.id, product_ids: productIds });
      if (mine !== asked) return;
      draft.reprice(found.rows);
      pricing.value = 'ready';
    } catch (error) {
      if (mine !== asked) return;
      pricingFailure.value = said(error);
      pricing.value = 'error';
    }
  }

  return { pricing, pricingFailure, reprice };
}

export function useTakeOrder(draft: OrderDraft) {
  const { t } = useBaseI18n();
  const client = useLiveClient();
  const prices = linePrices(client, draft);
  const create = useCommand('sales_order.order.create');
  const update = useCommand('sales_order.order.update');
  const delivery = useCommand('sales_order.order.deliver');
  const attempt = attemptAt('sales-order');
  const saving = ref(false);
  const failure = ref<string | null>(null);
  const refusal = shallowRef<FormModalError | null>(null);
  // Why the order was not saved is about what was on screen: changing it takes the notice away.
  watch([draft.customer, draft.items, draft.delivery, draft.note], () => (failure.value = null), { deep: true });
  const content = () => ({ lines: draft.linesIn(), delivery_date: draft.delivery.value, note: draft.note.value });

  /** Saves the order on screen; its number, or `null` when it was refused. */
  async function save(): Promise<string | null> {
    const customer = draft.customer.value;
    const editing = draft.editing.value;
    if (!customer) return null;
    saving.value = true;
    failure.value = null;
    try {
      const saved = editing ? await update.run({ id: editing.id, ...content() }) : await create.run({ customer_id: customer.id, ...content() });
      draft.reset();
      return saved.number;
    } catch (error) {
      failure.value = said(error);
      return null;
    } finally {
      saving.value = false;
    }
  }

  /** Delivers and invoices the order on screen; its invoice's number, or `null` when it was refused. */
  async function deliver(choice: { payment: Payment; days: Terms }): Promise<string | null> {
    const customer = draft.customer.value;
    const editing = draft.editing.value;
    if (!customer) return null;
    refusal.value = null;
    const order = editing ? { id: editing.id } : { customer_id: customer.id };
    try {
      const done = await delivery.run({ ...order, ...content(), weights: draft.weightsIn(), ...choice, attempt_key: attempt.key() });
      attempt.done();
      draft.reset();
      return done.invoice_number;
    } catch (error) {
      const refused = refusalOf(error);
      refusal.value = attempt.lost(error) ? { ...refused, message: t('sales_order.deliver.unknown') } : refused;
      return null;
    }
  }

  return { saving, failure, refusal, delivering: delivery.pending, save, deliver, ...orderLoaders(client, draft, prices.reprice), ...prices };
}

export type TakeOrder = ReturnType<typeof useTakeOrder>;
