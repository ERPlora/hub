// What a draft holds as the composer edits it: its fields from what the server keeps, whether two of them are the same,
// whether anything was written beyond what a new one starts with, and what a save sends.
import { describe, expect, it } from 'vitest';

import { blank, formOf, refusedIn, sameForm, saveFields, startingForm } from './draftForm';
import { draftOut, LUCIA } from '../__tests__/draft-out';

const draft = draftOut;

describe('draftForm', () => {
  it('starts a reply to whom it goes and a new email empty', () => {
    expect(startingForm([LUCIA])).toEqual({ to: [LUCIA], cc: [], bcc: [], subject: '', text: '' });
    expect(startingForm([])).toEqual({ to: [], cc: [], bcc: [], subject: '', text: '' });
  });

  it('picks out the addresses a send refused, by the line and the place the Hub names', () => {
    const form = { ...startingForm([LUCIA]), bcc: [{ address: 'jefa@x.example', name: '' }, { address: 'owner@@example', name: '' }] };
    const fields = { 'bcc.1': '"owner@@example" is not a valid email address.', subject: 'Write the subject.', 'cc.0': 'x' };
    expect(refusedIn(fields, form)).toEqual({ to: [], cc: [], bcc: ['owner@@example'] });
    expect(refusedIn(undefined, form)).toEqual({ to: [], cc: [], bcc: [] });
  });

  it('takes the fields of what the server keeps, as copies', () => {
    const kept = draft({ cc: [{ address: 'jorge@x.example', name: '' }], bcc: [{ address: 'jefa@x.example', name: '' }], subject: 'Pedido' });
    const form = formOf(kept);
    expect(form).toEqual({
      to: [LUCIA],
      cc: [{ address: 'jorge@x.example', name: '' }],
      bcc: [{ address: 'jefa@x.example', name: '' }],
      subject: 'Pedido',
      text: 'Hola',
    });
    form.to.push({ address: 'otro@x.example', name: '' });
    expect(kept.to).toHaveLength(1);
  });

  it('tells two forms apart by any field, the order of the addresses included', () => {
    const a = formOf(draft());
    expect(sameForm(a, formOf(draft()))).toBe(true);
    expect(sameForm(a, { ...a, text: 'Hola.' })).toBe(false);
    expect(sameForm(a, { ...a, to: [LUCIA, LUCIA] })).toBe(false);
    expect(sameForm(a, { ...a, to: [{ ...LUCIA, name: '' }] })).toBe(false);
    expect(sameForm(a, { ...a, bcc: [LUCIA] })).toBe(false);
  });

  it('is blank while nothing was written beyond what it starts with and it carries no file', () => {
    const start = startingForm([LUCIA]);
    expect(blank(start, start, 0)).toBe(true);
    expect(blank({ ...start, text: '   ' }, start, 0)).toBe(true);
    expect(blank({ ...start, text: 'Hola' }, start, 0)).toBe(false);
    expect(blank({ ...start, to: [] }, start, 0)).toBe(false);
    expect(blank(start, start, 1)).toBe(false);
  });

  it('sends the fields of a save, trimmed of empty addresses', () => {
    const form = { to: [LUCIA, { address: '  ', name: '' }], cc: [], bcc: [{ address: ' ', name: '' }], subject: ' Pedido ', text: 'Hola' };
    expect(saveFields(form)).toEqual({ to: [LUCIA], cc: [], bcc: [], subject: 'Pedido', text: 'Hola' });
  });
});
