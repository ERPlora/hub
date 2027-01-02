// What the new order's screen sends (SALES_ORDER-F02, F05, F06, F10, F12): it saves the order on screen (a new one, or
// the pending one being changed), delivers and invoices it in one step, takes a pending order to change it or an order
// to repeat it, and prices the lines on screen again for their boxes when another customer is chosen or the boxes
// change, as a volume price depends on them. A refusal keeps the order on screen and says why. A new order saved, or a
// delivery, whose answer never came goes again with the key of the same attempt, so the server answers with the order it
// had saved or delivered instead of making another.
import type { FormModalError } from '@erplora/ui/components';
import { ApiError, type LiveClient, useCommand, useLiveClient } from '@erplora/ui/sdk';
import { ref, shallowRef, watch } from 'vue';

import { attemptAt } from '../../../../base/frontend/lib/attempt';
import { useAttemptedWrite } from '../../../../base/frontend/lib/attempted-write';
import { useBaseI18n } from '../../../../base/frontend/lib/i18n';

import type { CustomerRow, DeliverIn } from '../../../../frontend/generated/operation-types/sales_order';
import type { OrderDraft } from './useOrderDraft';

const said = (failure: unknown) => (failure instanceof Error && failure.message ? failure.message : String(failure));

function refusalOf(error: unknown): FormModalError {
  return error instanceof ApiError ? { code: error.code, message: error.message, status: error.status } : { code: 'client_error', message: said(error), status: 0 };
}

/** The order's customer is no longer in Customers (deleted, or their data erased): its order is neither changed nor
 *  repeated, and it can still be cancelled in the list. */
export class CustomerGone extends Error {}

/** What takes an existing order to the screen: a pending one to change it, any one to repeat it. */
function orderLoaders(client: LiveClient, draft: OrderDraft, { reprice, priced }: Pick<LinePrices, 'reprice' | 'priced'>) {
  const { t } = useBaseI18n();

  async function customerOf(id: string): Promise<CustomerRow> {
    const found = await client.api.call('sales_order.order.customers', { customer_id: id });
    if (!found.rows[0]) throw new CustomerGone(t('sales_order.customerGone'));
    return found.rows[0];
  }

  /** Takes a pending order to change it, its lines at today's prices: the ones it is saved with. Nothing when it is no
   *  longer `wanted` by the time it arrives. */
  async function change(id: string, wanted: () => boolean = () => true): Promise<void> {
    const order = await client.api.call('sales_order.order.get', { id });
    const customer = await customerOf(order.customer_id);
    if (!wanted()) return;
    draft.load(order, customer);
    await reprice();
  }

  /** Takes an order's boxes for its customer at today's prices for those boxes; its number. */
  async function repeat(id: string): Promise<string> {
    const order = await client.api.call('sales_order.order.get', { id });
    const customer = await customerOf(order.customer_id);
    draft.reset();
    draft.customer.value = customer;
    const lines = order.lines.map((line) => ({ product_id: line.product_id, boxes: line.boxes }));
    const found = await client.api.call('sales_order.order.prices', {
      customer_id: customer.id,
      product_ids: lines.map((line) => line.product_id),
      boxes: lines.map((line) => line.boxes),
    });
    draft.repeat(lines, found.rows);
    priced();
    return order.number;
  }

  return { change, repeat };
}

/** The lines on screen priced again for their boxes, for the customer chosen instead, or a pending order's for today, as
 *  the order will be saved; only the answer to the last question counts. */
function linePrices(client: LiveClient, draft: OrderDraft) {
  const pricing = ref<'ready' | 'loading' | 'error'>('ready');
  const pricingFailure = ref<string | null>(null);
  let asked = 0;
  // The customer and the boxes of each line the prices on screen are for: boxes put back as they were ask nothing.
  const onScreen = () => JSON.stringify([draft.customer.value?.id, draft.items.value.map((item) => [item.productId, item.boxes])]);
  let pricedFor: string | null = null;

  async function reprice(): Promise<void> {
    const mine = ++asked;
    const customer = draft.customer.value;
    const lines = draft.items.value;
    const asking = onScreen();
    pricingFailure.value = null;
    if (!customer || lines.length === 0) {
      pricing.value = 'ready';
      return;
    }
    pricing.value = 'loading';
    try {
      const found = await client.api.call('sales_order.order.prices', {
        customer_id: customer.id,
        product_ids: lines.map((item) => item.productId),
        boxes: lines.map((item) => item.boxes),
      });
      if (mine !== asked) return;
      draft.reprice(found.rows);
      pricedFor = asking;
      pricing.value = 'ready';
    } catch (error) {
      if (mine !== asked) return;
      pricingFailure.value = said(error);
      pricing.value = 'error';
    }
  }

  watch(draft.boxEdits, () => {
    if (onScreen() !== pricedFor) void reprice();
  });
  /** The lines on screen were just put down at the prices of their boxes. */
  const priced = () => (pricedFor = onScreen());
  return { pricing, pricingFailure, reprice, priced };
}

type LinePrices = ReturnType<typeof linePrices>;

const contentOf = (draft: OrderDraft) => ({ lines: draft.linesIn(), delivery_date: draft.delivery.value, note: draft.note.value });

/** «Save order»: the order on screen saved, a new one or the pending one being changed. A new one whose answer was lost
 *  says that it could not be confirmed, and saving it again is the same attempt. */
function orderSave(draft: OrderDraft) {
  const { t } = useBaseI18n();
  const create = useAttemptedWrite('sales_order.order.create', 'sales-order-new');
  const update = useCommand('sales_order.order.update');
  const saving = ref(false);
  const failure = ref<string | null>(null);
  /** The last save never heard back: whether the order was saved is unknown, and `failure` says so. */
  const unconfirmed = ref(false);
  // Why the order was not saved is about what was on screen: changing it takes the notice away.
  watch([draft.customer, draft.items, draft.delivery, draft.note], () => (failure.value = null), { deep: true });

  /** Saves the order on screen; its number, or `null` when it was refused. */
  async function save(): Promise<string | null> {
    const customer = draft.customer.value;
    const editing = draft.editing.value;
    if (!customer) return null;
    saving.value = true;
    failure.value = null;
    try {
      const content = contentOf(draft);
      const saved = editing ? await update.run({ id: editing.id, ...content }) : await create.run({ customer_id: customer.id, ...content });
      draft.reset();
      return saved.number;
    } catch (error) {
      unconfirmed.value = !editing && create.lost.value;
      failure.value = unconfirmed.value ? t('sales_order.panel.saveUnknown') : said(error);
      return null;
    } finally {
      saving.value = false;
    }
  }

  return { saving, failure, unconfirmed, save };
}

export function useTakeOrder(draft: OrderDraft) {
  const { t } = useBaseI18n();
  const client = useLiveClient();
  const prices = linePrices(client, draft);
  const delivery = useCommand('sales_order.order.deliver');
  const attempt = attemptAt('sales-order');
  const refusal = shallowRef<FormModalError | null>(null);

  /** Delivers and invoices the order on screen; its invoice's number, or `null` when it was refused. */
  async function deliver(choice: { payment: DeliverIn['payment']; days: NonNullable<DeliverIn['days']> }): Promise<string | null> {
    const customer = draft.customer.value;
    const editing = draft.editing.value;
    if (!customer) return null;
    refusal.value = null;
    const order = editing ? { id: editing.id } : { customer_id: customer.id };
    try {
      const done = await delivery.run({ ...order, ...contentOf(draft), weights: draft.weightsIn(), ...choice, attempt_key: attempt.key() });
      attempt.done();
      draft.reset();
      return done.invoice_number;
    } catch (error) {
      const refused = refusalOf(error);
      refusal.value = attempt.lost(error) ? { ...refused, message: t('sales_order.deliver.unknown') } : refused;
      return null;
    }
  }

  const { pricing, pricingFailure, reprice } = prices;
  return { ...orderSave(draft), refusal, delivering: delivery.pending, deliver, ...orderLoaders(client, draft, prices), pricing, pricingFailure, reprice };
}

export type TakeOrder = ReturnType<typeof useTakeOrder>;
