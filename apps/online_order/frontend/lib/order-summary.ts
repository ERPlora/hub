// What an order asks for, line by line («2× Croquettes (Aioli) «No salt»», «0,75 kg Prawns»), or on one line with the
// lines joined: the staff's list of orders and the customer's own orders say it alike, a weight with its unit as an
// order ticket writes it.
import { orderTicketQuantity } from '@erplora/ui/components';

import type { WaitingLineOut } from '../../../../frontend/generated/operation-types/online_order';

function lineText(line: WaitingLineOut, locale: string): string {
  const picks = line.picks.length ? ` (${line.picks.join(', ')})` : '';
  const note = line.notes ? ` «${line.notes}»` : '';
  return `${orderTicketQuantity(line.quantity, line.unit, locale)} ${line.name}${picks}${note}`;
}

export function orderLines(lines: readonly WaitingLineOut[], locale: string): string[] {
  return lines.map((line) => lineText(line, locale));
}

export function orderSummary(lines: readonly WaitingLineOut[], locale: string): string {
  return orderLines(lines, locale).join(' · ');
}
