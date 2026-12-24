// What the new order's screen sends (SALES_ORDER-F02, F05, F06, F10, F12): it saves the order on screen (a new one, or
// the pending one being changed), delivers and invoices it in one step, takes a pending order to change it or an order
// to repeat it, and prices the lines on screen again for their boxes when another customer is chosen or the boxes
// change, as a volume price depends on them. A refusal keeps the order on screen and says why.
import type { FormModalError } from '@erplora/ui/components';
import { ApiError, type LiveClient, useCommand, useLiveClient } from '@erplora/ui/sdk';
import { ref, shallowRef, watch } from 'vue';

import type { CustomerRow, Payment, Terms } from '../operations';
import type { OrderDraft } from './useOrderDraft';

const said = (failure: unknown) => (failure instanceof Error && failure.message ? failure.message : String(failure));

// A business on a small plan reads one thing at a time: while another read (the catalog) holds it, the server answers
// 503 `base.hub_busy` and asks to come back in a second. The prices are asked up to three times, a second apart, before
// saying so; any other failure is said at once.
const BUSY_TRIES = 3;
const BUSY_WAIT_MS = 1000;
const busy = (error: unknown) => error instanceof ApiError && error.code === 'base.hub_busy';
const pause = () => new Promise((resolve) => setTimeout(resolve, BUSY_WAIT_MS));

interface PricesQuestion {
  customer_id: string;
  product_ids: string[];
  boxes: number[];
}

/** The prices of `question`, asked again while the business is busy and the answer is still `wanted`. */
async function pricesOf(client: LiveClient, question: PricesQuestion, wanted: () => boolean = () => true) {
  for (let tries = 1; ; tries++) {
    try {
      return await client.api.call('sales_order.order.prices', question);
    } catch (error) {
      if (!busy(error) || tries >= BUSY_TRIES || !wanted()) throw error;
      await pause();
    }
  }
}

function refusalOf(error: unknown): FormModalError {
  return error instanceof ApiError ? { code: error.code, message: error.message, status: error.status } : { code: 'client_error', message: said(error), status: 0 };
}

/** What takes an existing order to the screen: a pending one to change it, any one to repeat it. */
function orderLoaders(client: LiveClient, draft: OrderDraft, { reprice, priced }: Pick<LinePrices, 'reprice' | 'priced'>) {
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

  /** Takes an order's boxes for its customer at today's prices for those boxes; its number. */
  async function repeat(id: string): Promise<string | null> {
    const order = await client.api.call('sales_order.order.get', { id });
    const customer = await customerOf(order.customer_id);
    if (!customer) return null;
    draft.reset();
    draft.customer.value = customer;
    const lines = order.lines.map((line) => ({ product_id: line.product_id, boxes: line.boxes }));
    const found = await pricesOf(client, {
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
    const question = { customer_id: customer.id, product_ids: lines.map((item) => item.productId), boxes: lines.map((item) => item.boxes) };
    try {
      const found = await pricesOf(client, question, () => mine === asked);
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

export function useTakeOrder(draft: OrderDraft) {
  const client = useLiveClient();
  const prices = linePrices(client, draft);
  const create = useCommand('sales_order.order.create');
  const update = useCommand('sales_order.order.update');
  const delivery = useCommand('sales_order.order.deliver');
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
      const done = await delivery.run({ ...order, ...content(), weights: draft.weightsIn(), ...choice });
      draft.reset();
      return done.invoice_number;
    } catch (error) {
      refusal.value = refusalOf(error);
      return null;
    }
  }

  const { pricing, pricingFailure, reprice } = prices;
  return { saving, failure, refusal, delivering: delivery.pending, save, deliver, ...orderLoaders(client, draft, prices), pricing, pricingFailure, reprice };
}

export type TakeOrder = ReturnType<typeof useTakeOrder>;
