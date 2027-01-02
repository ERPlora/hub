import { useCommand } from '@erplora/ui/sdk';
import { toastError } from '@erplora/ui/shell';

import { withApproval } from '../../lib/approval';
import type { OrderLineOut } from '../../../../../frontend/generated/operation-types/sale';
import { useT } from '../useT';
import { type CheckWrites, toast } from './useCheckWrites';
import { useLineNote } from './useLineNote';

export function useLineChanges({ attempt, typed }: CheckWrites) {
  const t = useT();
  const updateLine = useCommand('sale.order.update_line');
  const removeLine = useCommand('sale.order.remove_line');
  const lineStaff = useCommand('sale.order.set_line_staff');
  const voidLineCommand = useCommand('sale.order.void_line');

  /** A refusal stays under the line's stepper, with the figure asked; a line without one says it in a toast. */
  async function setQuantity(line: OrderLineOut, quantity: string): Promise<void> {
    typed.asked(line.id);
    let kept = false;
    const done = await attempt(
      (id) =>
        Number(quantity) === 0
          ? removeLine.run({ order_id: id, line_id: line.id })
          : updateLine.run({ order_id: id, line_id: line.id, quantity }),
      'sale.pos.lineChangeFailed',
      { refused: (words) => (kept = typed.refused(line, words)) },
    );
    if (!done.ok && !kept) toastError(done.message);
  }

  const toggleGift = (line: OrderLineOut) =>
    toast(
      attempt(
        (id) =>
          updateLine.run({
            order_id: id,
            line_id: line.id,
            is_gift: !line.is_gift,
            gift_reason: line.is_gift ? '' : t('sale.pos.giftReason'),
          }),
        'sale.pos.lineChangeFailed',
      ),
    );

  const setNote = useLineNote(attempt);

  const setLineStaff = (line: OrderLineOut, staffId: string | null) =>
    toast(attempt((id) => lineStaff.run({ order_id: id, line_id: line.id, staff_id: staffId }), 'sale.pos.lineStaffFailed'));

  const voidLine = (line: OrderLineOut, reason: string) =>
    attempt((id) => withApproval(() => voidLineCommand.run({ order_id: id, line_id: line.id, reason })), 'sale.pos.voidLineFailed');

  return { setQuantity, toggleGift, setNote, setLineStaff, voidLine };
}
