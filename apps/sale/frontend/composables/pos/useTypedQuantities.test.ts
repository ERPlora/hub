// What the check holds typed and not saved, line by line: a figure that reads two ways and the words of a refused one.
import { describe, expect, it } from 'vitest';

import { line, order } from '../../components/pos/__tests__/fixtures';
import { createTypedQuantities } from './useTypedQuantities';

const UNSAVED = 'A quantity on the check is not saved yet. Correct it to go on.';
const WEIGHED = line({ id: 'l1', unit: 'kg', quantity: '1.000' });
const SENT = line({ id: 'l2', fired_at: '2026-12-26T09:00:00Z', round_no: 1 });
const BY_VOUCHER = line({ id: 'l3', paid_by_voucher: true });
const CHECK = order({ id: 'o1', lines: [WEIGHED, SENT, BY_VOUCHER] });

describe('createTypedQuantities', () => {
  it('a figure that reads two ways on a line keeps the check from going on until it is settled', () => {
    const typed = createTypedQuantities((key) => key);
    expect(typed.verdict(CHECK)).toEqual({ ok: true });
    typed.unsettled('l1', true);
    expect(typed.verdict(CHECK)).toEqual({ ok: false, message: 'sale.pos.quantityUnsaved' });
    typed.unsettled('l1', false);
    expect(typed.verdict(CHECK)).toEqual({ ok: true });
  });

  it('a refused figure stays under its stepper until another is asked for that line', () => {
    const typed = createTypedQuantities(() => UNSAVED);
    expect(typed.refused(WEIGHED, 'Off the step.')).toBe(true);
    expect(typed.refusalOf('l1')).toBe('Off the step.');
    expect(typed.verdict(CHECK)).toEqual({ ok: false, message: UNSAVED });
    typed.asked('l2');
    expect(typed.refusalOf('l1')).toBe('Off the step.');
    typed.asked('l1');
    expect([typed.refusalOf('l1'), typed.verdict(CHECK)]).toEqual(['', { ok: true }]);
  });

  // Sent to the kitchen or paid with a voucher, a line has no stepper to keep words under: they are said elsewhere.
  it('a line without its stepper keeps nothing, and what a line kept goes once it has none', () => {
    const typed = createTypedQuantities(() => UNSAVED);
    expect(typed.refused(SENT, 'No.')).toBe(false);
    expect(typed.refused(BY_VOUCHER, 'No.')).toBe(false);
    expect(typed.verdict(CHECK)).toEqual({ ok: true });
    typed.unsettled('l1', true);
    typed.refused(WEIGHED, 'Off the step.');
    const fired = order({ id: 'o1', lines: [{ ...WEIGHED, fired_at: '2026-12-26T09:05:00Z' }] });
    expect(typed.verdict(fired)).toEqual({ ok: true });
    expect(typed.verdict(order({ id: 'o1', lines: [] }))).toEqual({ ok: true });
    expect(typed.verdict(null)).toEqual({ ok: true });
  });

  it('another check is judged by its own lines only', () => {
    const typed = createTypedQuantities(() => UNSAVED);
    typed.unsettled('l1', true);
    typed.refused(WEIGHED, 'Off the step.');
    expect(typed.verdict(order({ id: 'o2', lines: [line({ id: 'l9', unit: 'kg' })] }))).toEqual({ ok: true });
  });
});
