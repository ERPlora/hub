// What the order a customer is about to send comes to while the business's prices do not carry the VAT: the till adds it
// once on each rate's lines, so the total is not the sum of the prices shown, and the server values the order
// (online_order.public.quote) a moment after it last changes. Until it answers the figures are unknown and nothing is
// guessed (a change clears the last answer at once); an older answer never overwrites a newer one. While the prices
// carry the VAT there is nothing to ask (null). A price that changed is not a change of the order: the page asks again.
import type { ApiClient } from '@erplora/ui/sdk';
import { type Ref, ref, watch } from 'vue';

import { type BasketLine, toSend } from '../lib/basket';
import type {} from '../operations/quote';

/** A moment after the last change: a quantity tapped several times is asked once. */
export const QUOTE_DELAY_MS = 250;

export interface OrderFigures {
  dishes: number | null;
  /** Each line's share of the total, in the order's order. */
  lines: number[] | null;
  delivery_fee: number | null;
  total: number | null;
  /** The server could not value it: asked again at the next change. */
  failed: boolean;
}

export interface QuoteAsked {
  where: { code?: string };
  lines: Ref<BasketLine[]>;
  postalCode: Ref<string | undefined>;
  active: Ref<boolean>;
}

const UNKNOWN: OrderFigures = { dishes: null, lines: null, delivery_fee: null, total: null, failed: false };

export interface OrderQuote {
  figures: Ref<OrderFigures | null>;
  /** Values the order again as it is, a moment from now. */
  again: () => void;
}

export function useOrderQuote(api: ApiClient, asked: QuoteAsked): OrderQuote {
  const figures = ref<OrderFigures | null>(null);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let turn = 0;

  async function ask(mine: number): Promise<void> {
    const postal = asked.postalCode.value;
    const input = { ...asked.where, lines: toSend(asked.lines.value), ...(postal ? { postal_code: postal } : {}) };
    try {
      const quote = await api.call('online_order.public.quote', input);
      if (mine === turn) figures.value = { ...quote, failed: false };
    } catch {
      if (mine === turn) figures.value = { ...UNKNOWN, failed: true };
    }
  }

  function again(): void {
    clearTimeout(timer);
    turn += 1;
    if (!asked.active.value) figures.value = null;
    else if (!asked.lines.value.length) figures.value = { dishes: 0, lines: [], delivery_fee: 0, total: 0, failed: false };
    else {
      figures.value = { ...UNKNOWN };
      const mine = turn;
      timer = setTimeout(() => void ask(mine), QUOTE_DELAY_MS);
    }
  }

  watch([asked.active, asked.lines, asked.postalCode], again, { deep: true, immediate: true, flush: 'sync' });
  return { figures, again };
}
