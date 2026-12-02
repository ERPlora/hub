// What an order asks for, on one line («2× Croquettes (Aioli) «No salt» · 1× Menu of the day (Lentils, Hake)»): the
// staff's list of orders and the customer's own orders say it alike.
import type { WaitingLineOut } from '../operations';

function lineText(line: WaitingLineOut): string {
  const picks = line.picks.length ? ` (${line.picks.join(', ')})` : '';
  const note = line.notes ? ` «${line.notes}»` : '';
  return `${line.quantity}× ${line.name}${picks}${note}`;
}

export function orderSummary(lines: readonly WaitingLineOut[]): string {
  return lines.map(lineText).join(' · ');
}
