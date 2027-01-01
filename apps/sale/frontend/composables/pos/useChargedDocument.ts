// The document window of the sale the till has just charged (SALE-F01): the sale is known as soon as it is charged, and
// the window opens once the checkout sheet is done with it (a tip that could not be saved keeps the sheet open).
import { shallowRef } from 'vue';

import { sayQueued } from '../../../../../base/frontend/lib/print-queued';
import type { SaleOut } from '../../../../../frontend/generated/operation-types/sale';
import { useT } from '../useT';

export function useChargedDocument() {
  const t = useT();
  const documentOpen = shallowRef(false);
  const shownSale = shallowRef({ saleId: null as string | null, duplicate: false, appointmentId: null as string | null });

  /** The sale just charged. The paper on screen is a copy when the charge already queued its original for the printer
   *  (PRINTING-F07); a check charged `whole` brings its appointment, whose next one the window offers (APPOINTMENT-F17). */
  function take(sale: SaleOut, whole: boolean): void {
    shownSale.value = { saleId: sale.id, duplicate: !!sale.printed?.queued, appointmentId: whole ? (sale.appointment_id ?? null) : null };
  }

  /** Opens the window; a receipt the charge queued is said. */
  function show(sale: SaleOut): void {
    if (sale.printed?.queued) sayQueued(sale.printed, t);
    documentOpen.value = true;
  }

  return { documentOpen, shownSale, take, show };
}
