import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { draftOf, expectedTotal, inputOf, refusesAmount, totalMismatch, unplacedErrors, withChangesSince, withTotal, withVat } from './expenseDraft';

const MONEY = { currency: 'EUR', decimals: 2 };

describe('expense drafts', () => {
  it('reads server cents as editable localized amounts', () => {
    const draft = draftOf(expenseDetail({ withholding_amount: 500, withholding_rate: '5.00' }), 'es', MONEY);
    expect(draft.vat_breakdown[0]).toEqual({ base: '100,00', rate: '21', tax: '21,00' });
    expect(draft.total).toBe('121,00');
    expect(draft.withholding_amount).toBe('5,00');
    expect(draft.withholding_rate).toBe('5');
  });

  it('writes a stored rate as a person types it in the page language, never with the point of English', () => {
    const detail = expenseDetail({ vat_breakdown: [{ base: 10000, rate: '5.20', tax: 520 }], withholding_rate: '7.50' });
    const es = draftOf(detail, 'es', MONEY);
    expect([es.vat_breakdown[0].rate, es.withholding_rate]).toEqual(['5,2', '7,5']);
    const en = draftOf(detail, 'en', MONEY);
    expect([en.vat_breakdown[0].rate, en.withholding_rate]).toEqual(['5.2', '7.5']);
    expect(draftOf(expenseDetail({ withholding_rate: null }), 'es', MONEY).withholding_rate).toBe('');
  });

  it('sends a rate and a withholding typed with a comma as the server reads them («5,2» is 5.2, never 52)', () => {
    const draft = draftOf(expenseDetail({ vat_breakdown: [] }), 'es', MONEY);
    draft.vat_breakdown = [{ base: '100', rate: '5,2', tax: '' }];
    draft.withholding_rate = '7,5';
    expect(inputOf(draft, MONEY)).toMatchObject({ vat_breakdown: [{ base: 10000, rate: '5.2', tax: 520 }], withholding_rate: '7.5' });
  });

  it('writes cents and nullable fields in the existing update shape', () => {
    const input = inputOf(draftOf(expenseDetail(), 'en', MONEY));
    expect(input).toMatchObject({
      id: 'e1', kind: 'invoice', supplier_name: 'Iberdrola', supplier_tax_id: 'A95758389', number: 'F-2026-12',
      issue_date: '2026-12-03', vat_breakdown: [{ base: 10000, rate: '21', tax: 2100 }], total: 12100,
      category: 'supplies', paid: false, due_date: '2026-12-20',
    });
  });

  it('clears an optional due date and category instead of sending empty wire values', () => {
    const draft = draftOf(expenseDetail(), 'en', MONEY);
    draft.due_date = '';
    draft.category = '';
    expect(inputOf(draft)).toMatchObject({ due_date: null, category: null });
  });

  it('keeps the due date of a paid expense, whose form does not show it', () => {
    expect(inputOf(draftOf(expenseDetail({ paid: true }), 'en', MONEY))).toMatchObject({ paid: true, due_date: '2026-12-20' });
  });

  it('calculates bases plus VAT less withholding and notices a different total', () => {
    const draft = draftOf(expenseDetail({ withholding_amount: 500 }), 'en', MONEY);
    expect(expectedTotal(draft)).toBe(11600);
    expect(totalMismatch(draft)).toBe(true);
    draft.total = '116.00';
    expect(totalMismatch(draft)).toBe(false);
  });

  it('does not invent a sum warning for a receipt without VAT lines', () => {
    const draft = draftOf(expenseDetail({ kind: 'receipt', vat_breakdown: [] }), 'en', MONEY);
    expect(totalMismatch(draft)).toBe(false);
  });

  it('sends the VAT of a line left empty worked out from its base and rate, also at 0 %', () => {
    const draft = draftOf(expenseDetail({ vat_breakdown: [] }), 'es', MONEY);
    draft.vat_breakdown = [{ base: '9,67', rate: '0', tax: '' }, { base: '9,67', rate: '21', tax: ' ' }, { base: '10', rate: '5.5', tax: '0,50' }];
    draft.total = '31,87';
    expect(inputOf(draft, MONEY).vat_breakdown).toEqual([
      { base: 967, rate: '0', tax: 0 }, { base: 967, rate: '21', tax: 203 }, { base: 1000, rate: '5.5', tax: 50 },
    ]);
    expect(expectedTotal(draft, MONEY)).toBe(3187);
    expect(totalMismatch(draft, MONEY)).toBe(false);
  });

  it('leaves the VAT of a line empty when its base or rate cannot be read, for the server to point at it', () => {
    const draft = draftOf(expenseDetail({ vat_breakdown: [] }), 'en', MONEY);
    draft.vat_breakdown = [{ base: '', rate: '21', tax: '' }, { base: '10', rate: '', tax: '' }];
    expect(inputOf(draft, MONEY).vat_breakdown).toEqual([{ base: null, rate: '21', tax: null }, { base: 1000, rate: '', tax: null }]);
  });
});

describe('a VAT line being typed', () => {
  const ES = { locale: 'es', money: MONEY };
  const line = { base: '', rate: '21', tax: '' };

  it('works its VAT out as its base and rate change', () => {
    const based = withVat(line, { base: '9,67' }, ES);
    expect(based).toEqual({ base: '9,67', rate: '21', tax: '2,03' });
    expect(withVat(based, { rate: '0' }, ES)).toEqual({ base: '9,67', rate: '0', tax: '0,00' });
    expect(withVat(based, { base: '9,' }, ES).tax).not.toBe('2,03');
  });

  it('keeps a VAT typed by hand when its base or rate change after', () => {
    const typed = withVat(withVat(line, { base: '9,67' }, ES), { tax: '2,00' }, ES);
    expect(typed.tax).toBe('2,00');
    expect(withVat(typed, { base: '20' }, ES)).toEqual({ base: '20', rate: '21', tax: '2,00' });
    expect(withVat(typed, { rate: '10' }, ES).tax).toBe('2,00');
  });
});

describe('the total of a draft being typed', () => {
  const ES = { locale: 'es', money: MONEY };
  const unread = draftOf(expenseDetail({ vat_breakdown: [], total: 0 }), 'es', MONEY);

  it('follows the lines less the withholding, starting from an empty form or an empty total', () => {
    const lined = withTotal(unread, { vat_breakdown: [{ base: '200', rate: '10', tax: '20,00' }] }, ES);
    expect(lined.total).toBe('220,00');
    expect(withTotal(lined, { withholding_amount: '20' }, ES).total).toBe('200,00');
    expect(withTotal({ ...lined, total: ' ' }, { kind: 'receipt' }, ES).total).toBe('220,00');
    const withheldFirst = { ...unread, withholding_amount: '22,50' };
    expect(withTotal(withheldFirst, { vat_breakdown: [{ base: '150', rate: '21', tax: '31,50' }] }, ES).total).toBe('159,00');
    const cleared = withTotal(withTotal(lined, { total: '230,00' }, ES), { total: '' }, ES);
    expect(withTotal(cleared, { withholding_amount: '20' }, ES).total).toBe('200,00');
  });

  // «+» adds an empty line: with a withholding already typed the sum is below zero, which the field does not take.
  it('is left empty while the lines do not cover the withholding, and follows them again once they do', () => {
    const emptyLine = withTotal({ ...unread, withholding_amount: '22,50' }, { vat_breakdown: [{ base: '', rate: '21', tax: '' }] }, ES);
    expect(emptyLine.total).toBe('');
    expect(withTotal(unread, { vat_breakdown: [{ base: '', rate: '21', tax: '' }] }, ES).total).toBe('0,00');
    expect(totalMismatch(emptyLine, MONEY)).toBe(false);
    expect(withTotal(emptyLine, { vat_breakdown: [{ base: '150', rate: '21', tax: '31,50' }] }, ES).total).toBe('159,00');
    const lined = withTotal(unread, { vat_breakdown: [{ base: '10', rate: '21', tax: '2,10' }] }, ES);
    const withheld = withTotal(lined, { withholding_amount: '22,50' }, ES);
    expect(withheld.total).toBe('');
    expect(withTotal(withheld, { vat_breakdown: [{ base: '150', rate: '21', tax: '31,50' }] }, ES).total).toBe('159,00');
  });

  it('keeps a total typed by hand, and the last one when every line is taken away', () => {
    const lined = withTotal(unread, { vat_breakdown: [{ base: '200', rate: '10', tax: '20,00' }] }, ES);
    const typed = withTotal(lined, { total: '230,00' }, ES);
    expect(withTotal(typed, { withholding_amount: '20' }, ES).total).toBe('230,00');
    expect(withTotal(lined, { vat_breakdown: [] }, ES).total).toBe('220,00');
    const typedFirst = withTotal(unread, { total: '15,00' }, ES);
    expect(withTotal(typedFirst, { vat_breakdown: [{ base: '', rate: '21', tax: '' }] }, ES).total).toBe('15,00');
    const emptied = withTotal(typed, { vat_breakdown: [] }, ES);
    expect(withTotal(emptied, { vat_breakdown: [{ base: '300', rate: '21', tax: '63,00' }] }, ES).total).toBe('230,00');
  });

  it('follows the lines again when every line is taken away and another added, while nobody typed it', () => {
    const lined = withTotal(unread, { vat_breakdown: [{ base: '200', rate: '21', tax: '42,00' }] }, ES);
    const relined = withTotal(withTotal(lined, { vat_breakdown: [] }, ES), { vat_breakdown: [{ base: '300', rate: '21', tax: '63,00' }] }, ES);
    expect(relined.total).toBe('363,00');
    expect(totalMismatch(relined, MONEY)).toBe(false);
    expect(draftOf(expenseDetail({ vat_breakdown: [], total: 1500 }), 'es', MONEY).total_typed).toBe(true);
  });
});

describe('the amounts a draft cannot be sent with', () => {
  const draft = draftOf(expenseDetail(), 'es', MONEY);
  const line = (base: string) => ({ ...draft, vat_breakdown: [{ base, rate: '21', tax: '' }] });

  it('are those its fields refuse, judged only once the money is known; one left empty goes, for the server to ask for', () => {
    expect(refusesAmount(line('-20'), MONEY)).toBe(true);
    expect(refusesAmount({ ...draft, total: '-5' }, MONEY)).toBe(true);
    expect(refusesAmount(line(''), MONEY)).toBe(false);
    expect(refusesAmount(line('-20'), undefined)).toBe(false);
  });
});

describe('the refusals of a draft', () => {
  const draft = draftOf(expenseDetail(), 'en', MONEY);

  it('leaves to the form every refusal it shows beside a field', () => {
    const shown = {
      supplier_name: 'a', supplier_tax_id: 'b', number: 'c', issue_date: 'd', category: 'e', vat_breakdown: 'f',
      'vat_breakdown.0.base': 'g', 'vat_breakdown.0.rate': 'h', 'vat_breakdown.0.tax': 'i', withholding_rate: 'j',
      withholding_amount: 'l', total: 'm', due_date: 'o',
    };
    expect(unplacedErrors(shown, draft)).toEqual([]);
  });

  it('gives back the refusals no field of the form can show', () => {
    const refused = { supplier_name: 'Fill this in', 'vat_breakdown.3.tax': 'Enter a whole number.', __all__: 'Something else' };
    expect(unplacedErrors(refused, draft)).toEqual(['Enter a whole number.', 'Something else']);
    expect(unplacedErrors({ due_date: 'Invalid date' }, { ...draft, paid: true })).toEqual(['Invalid date']);
  });

  it('gives back the refusal of the document type or the payment: a choice has no field to say it under', () => {
    expect(unplacedErrors({ kind: 'Choose a document type', paid: 'Choose a payment state' }, draft)).toEqual(['Choose a document type', 'Choose a payment state']);
  });
});

describe('a draft typed on while it was being saved', () => {
  const sent = draftOf(expenseDetail(), 'es', MONEY);
  const saved = { ...sent, supplier_name: 'IBERDROLA SA' };

  it('keeps what was changed since, and takes the rest from what the Hub saved', () => {
    expect(withChangesSince(sent, { ...sent, number: 'F-12' }, saved)).toEqual({ ...saved, number: 'F-12' });
  });

  it('is what the Hub saved when nothing was changed since', () => {
    expect(withChangesSince(sent, { ...sent }, saved)).toEqual(saved);
  });
});
