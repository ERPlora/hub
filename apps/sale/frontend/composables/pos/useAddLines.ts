// The lines added to the check on screen: a product of the catalogue with its options of Modifiers, an open price, a
// service of Services and a menu of Menus. The first line opens the check (`sale.order.open`, with the title typed
// before, who serves it and the line sealed with the chosen professional) and the device remembers it; the next lines
// go to it; a second tap on a product raises its pending line (same professional, no note, discount or comp). What a
// sheet adds to an open check (a dish with its options, an open price, a service at the amount typed, a menu) carries
// the key of its attempt: when the answer is lost, the sheet says so and adding it again is the same attempt, which
// never puts the line twice on the check; every sheet opened is another attempt. A tap is one more each time: no key.
import { useCommand } from '@erplora/ui/sdk';
import { useSession } from '@erplora/ui/shell';

import { attemptAt } from '../../../../../base/frontend/lib/attempt';
import { mergeableLine, mergeableServiceLine, plusOne } from '../../components/pos/till';
import { withApproval } from '../../lib/approval';
import type { ComboChoiceIn } from '../../operations/lines';
import type { OrderOut } from '../../operations/orders';
import { useT } from '../useT';
import { type CheckWrites, toast } from './useCheckWrites';
import type { OpenLine, TillOptions, WriteResult } from './useTill';

type Opening = Pick<TillOptions, 'onOpened' | 'opening'>;
type Lines = CheckWrites & ReturnType<typeof useOpening> & { sheets: ReturnType<typeof useSheetAttempts> };
/** Sends a line to the open check with what `key` adds to it (the key of an attempt, or nothing), and says how it went. */
type Adds = (add: (key: { attempt_key?: string }) => Promise<OrderOut>) => Promise<WriteResult>;

const staffOf = (staffId: string | null) => (staffId ? { staff_id: staffId } : {});

function useOpening({ check, pendingLabel, accept, wordsOf }: CheckWrites, options: Opening) {
  const open = useCommand('sale.order.open');
  const labelOf = () => ({ ...(pendingLabel.value ? { label: pendingLabel.value } : {}), ...options.opening?.() });

  async function opened(write: () => Promise<OrderOut>): Promise<void> {
    const created = await write();
    check.remember(created.id);
    pendingLabel.value = '';
    accept(created);
    options.onOpened?.(created.id);
  }

  /** The check opened by `write`, with the line in it. */
  async function opening(write: () => Promise<OrderOut>): Promise<WriteResult> {
    try {
      await opened(write);
      return { ok: true };
    } catch (error) {
      return { ok: false, message: wordsOf(error, 'sale.pos.lineNotSaved') };
    }
  }

  /** A line written to the open check by `write`, with no key: a tap, or a raised quantity. */
  async function written(write: () => Promise<OrderOut>): Promise<WriteResult> {
    try {
      accept(await write());
      return { ok: true };
    } catch (error) {
      return { ok: false, message: wordsOf(error, 'sale.pos.lineNotSaved') };
    }
  }

  const plain: Adds = (add) => written(() => add({}));

  return { open, labelOf, opened, opening, written, plain };
}

/** The attempts of the sheets at adding a line to the open check: `attemptOf` makes one, and `start` (a sheet opens)
 *  makes every next add another attempt. */
function useSheetAttempts({ accept, wordsOf }: CheckWrites) {
  const t = useT();
  const attempts: ReturnType<typeof attemptAt>[] = [];

  /** `unconfirmed` is what the sheet says when the answer of its add is lost. */
  function attemptOf(of: string, unconfirmed: string): Adds {
    const attempt = attemptAt(of);
    attempts.push(attempt);
    return async (add) => {
      try {
        accept(await add({ attempt_key: attempt.key() }));
        attempt.done();
        return { ok: true };
      } catch (error) {
        return { ok: false, message: attempt.lost(error) ? t(unconfirmed) : wordsOf(error, 'sale.pos.lineNotSaved') };
      }
    };
  }

  return { attemptOf, start: () => attempts.forEach((attempt) => attempt.done()) };
}

function useProductLines({ serial, order, check, open, labelOf, opening, written, plain, sheets }: Lines) {
  const addLine = useCommand('sale.order.add_line');
  const updateLine = useCommand('sale.order.update_line');
  const keyed = sheets.attemptOf('sale-item', 'sale.pos.itemUnconfirmed');

  /** A product added to the check, its add sent as `adds` says. */
  const productLine =
    (adds: Adds) =>
    (product: { id: string }, staffId: string | null, optionIds: readonly string[] = []): Promise<WriteResult> => {
      // Only the ids travel: Modifiers values them on the server (a price from the browser buys nothing).
      const line = { product_id: product.id, ...staffOf(staffId), ...(optionIds.length ? { option_ids: [...optionIds] } : {}) };
      return serial(async () => {
        const id = order.value?.id ?? check.id.value;
        if (!id) return opening(() => open.run({ ...labelOf(), lines: [line] }));
        // A line with options is a dish of its own: it never raises another, nor is raised.
        const merge = order.value && !optionIds.length ? mergeableLine(order.value.lines, product.id, staffId) : undefined;
        if (merge) return written(() => updateLine.run({ order_id: id, line_id: merge.id, quantity: plusOne(merge.quantity) }));
        return adds((key) => addLine.run({ order_id: id, ...line, ...key }));
      });
    };

  /** From the sheet of its options. */
  const addProductLine = productLine(keyed);
  const tapped = productLine(plain);
  const addProduct = (product: { id: string }, staffId: string | null, optionIds: readonly string[] = []) =>
    toast(tapped(product, staffId, optionIds));

  return { addProductLine, addProduct };
}

function useOpenLine({ serial, order, check, open, labelOf, opening, sheets }: Lines) {
  const session = useSession();
  const addOpen = useCommand('sale.order.add_open_line');
  const keyed = sheets.attemptOf('sale-open-price', 'sale.pos.openPriceUnconfirmed');

  function addOpenLine(line: OpenLine, staffId: string | null): Promise<WriteResult> {
    const typed = { ...line, ...staffOf(staffId) };
    return serial(async () => {
      if (!(order.value?.id ?? check.id.value)) {
        if (session.can('sale.sell_open_price')) return opening(() => open.run({ ...labelOf(), open_lines: [typed] }));
        // Whoever may not sell at an open price opens the check empty and the line waits for a manager's approval.
        const empty = await opening(() => open.run({ ...labelOf() }));
        if (!empty.ok) return empty;
      }
      const orderId = (order.value?.id ?? check.id.value) as string;
      return keyed((key) => withApproval(() => addOpen.run({ order_id: orderId, ...typed, ...key })));
    });
  }

  return addOpenLine;
}

function useServiceLine({ serial, order, check, open, labelOf, opening, written, plain, sheets }: Lines) {
  const updateLine = useCommand('sale.order.update_line');
  const addServiceLine = useCommand('sale.order.add_service_line');
  const keyed = sheets.attemptOf('sale-service', 'sale.pos.serviceUnconfirmed');

  function addService(service: { id: string }, staffId: string | null, unitPrice?: number): Promise<WriteResult> {
    const line = { service_id: service.id, ...(unitPrice === undefined ? {} : { unit_price: unitPrice }), ...staffOf(staffId) };
    return serial(async () => {
      const id = order.value?.id ?? check.id.value;
      if (!id) return opening(() => open.run({ ...labelOf(), service_lines: [line] }));
      const merge = unitPrice === undefined && order.value ? mergeableServiceLine(order.value.lines, service.id, staffId) : undefined;
      if (merge) return written(() => updateLine.run({ order_id: id, line_id: merge.id, quantity: plusOne(merge.quantity) }));
      // A service at the amount typed comes from its sheet; one of a fixed price, tapped, is one more each time.
      return (unitPrice === undefined ? plain : keyed)((key) => addServiceLine.run({ order_id: id, ...line, ...key }));
    });
  }

  return addService;
}

function useComboLine({ serial, order, check, open, labelOf, opening, sheets }: Lines) {
  const addCombo = useCommand('sale.order.add_combo_line');
  const keyed = sheets.attemptOf('sale-menu', 'sale.pos.menuUnconfirmed');

  function addComboLine(combo: { id: string }, staffId: string | null, choices: readonly ComboChoiceIn[]): Promise<WriteResult> {
    // Only the choices travel: Menus prices the menu on the server. Each menu is a line of its own (its dishes
    // differ), so a second one never raises the first.
    const menu = { combo_id: combo.id, choices: [...choices], ...staffOf(staffId) };
    return serial(async () => {
      const id = order.value?.id ?? check.id.value;
      if (!id) return opening(() => open.run({ ...labelOf(), combo_lines: [menu] }));
      return keyed((key) => addCombo.run({ order_id: id, ...menu, ...key }));
    });
  }

  return addComboLine;
}

export function useAddLines(writes: CheckWrites, options: Opening) {
  const sheets = useSheetAttempts(writes);
  const lines = { ...writes, ...useOpening(writes, options), sheets };
  return {
    ...useProductLines(lines),
    addOpenLine: useOpenLine(lines),
    addService: useServiceLine(lines),
    addComboLine: useComboLine(lines),
    startLines: sheets.start,
  };
}
