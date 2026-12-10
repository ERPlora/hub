import { describe, expect, it } from 'vitest';

import { judged } from './judged';

describe('judged', () => {
  it('says what the screen judged wrong as a refusal by fields, with the first reason as its message', () => {
    expect(judged({ clock_out_at: 'Must be after the clock-in.', reason: 'Write a reason.' })).toEqual({
      message: 'Must be after the clock-in.',
      fields: { clock_out_at: 'Must be after the clock-in.', reason: 'Write a reason.' },
    });
  });

  it('leaves out the fields with nothing wrong; with none, there is no refusal', () => {
    expect(judged({ name: '', reason: 'Write a reason.', when: undefined })?.fields).toEqual({ reason: 'Write a reason.' });
    expect([judged({}), judged({ name: '', when: undefined })]).toEqual([null, null]);
  });
});
