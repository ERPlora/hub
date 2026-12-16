// What a draft holds as the composer edits it: its fields from what the server keeps, whether two of them are the same,
// whether anything was written beyond what a new one starts with, and what a save sends.
import { describe, expect, it } from 'vitest';

import type { DraftOut } from '../operations/drafts';
import { blank, formOf, sameForm, saveFields, startingForm } from './draftForm';

const LUCIA = { address: 'lucia@cliente.example', name: 'Lucía Ferrer' };

const draft = (over: Partial<DraftOut> = {}): DraftOut => ({
  id: 'd1',
  send_key: 'k1',
  account_id: 'a1',
  account_address: 'citas@salon.example',
  conversation_id: 'c1',
  answers_id: 'm1',
  to: [LUCIA],
  cc: [],
  subject: '',
  text: 'Hola',
  attachments: [],
  author_id: 'u1',
  author_name: 'Luis',
  mine: true,
  status: 'draft',
  send_at: null,
  saved_at: '2026-12-03T10:00:00Z',
  version: 1,
  ...over,
});

describe('draftForm', () => {
  it('starts a reply to whom it goes and a new email empty', () => {
    expect(startingForm([LUCIA])).toEqual({ to: [LUCIA], cc: [], subject: '', text: '' });
    expect(startingForm([])).toEqual({ to: [], cc: [], subject: '', text: '' });
  });

  it('takes the fields of what the server keeps, as copies', () => {
    const kept = draft({ cc: [{ address: 'jorge@x.example', name: '' }], subject: 'Pedido' });
    const form = formOf(kept);
    expect(form).toEqual({ to: [LUCIA], cc: [{ address: 'jorge@x.example', name: '' }], subject: 'Pedido', text: 'Hola' });
    form.to.push({ address: 'otro@x.example', name: '' });
    expect(kept.to).toHaveLength(1);
  });

  it('tells two forms apart by any field, the order of the addresses included', () => {
    const a = formOf(draft());
    expect(sameForm(a, formOf(draft()))).toBe(true);
    expect(sameForm(a, { ...a, text: 'Hola.' })).toBe(false);
    expect(sameForm(a, { ...a, to: [LUCIA, LUCIA] })).toBe(false);
    expect(sameForm(a, { ...a, to: [{ ...LUCIA, name: '' }] })).toBe(false);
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
    const form = { to: [LUCIA, { address: '  ', name: '' }], cc: [], subject: ' Pedido ', text: 'Hola' };
    expect(saveFields(form)).toEqual({ to: [LUCIA], cc: [], subject: 'Pedido', text: 'Hola' });
  });
});
