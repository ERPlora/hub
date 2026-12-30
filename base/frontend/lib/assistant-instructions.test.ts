// What the model of the assistant of the browser is told: how its tools work and, last and alone, the language.
import { describe, expect, it } from 'vitest';

import { instructions } from './assistant-instructions';

describe('the instructions of the assistant of the browser', () => {
  it('name its tools, the help and what to do when the API says no', () => {
    const text = instructions('es');
    for (const named of ['`hub_describe`', '`hub_read`', '`hub_write`', '`screen_read`', '`screen_fill`', '`base.help.get`', '`<app>.<entity>.<action>`']) {
      expect(text).toContain(named);
    }
    expect(text).toMatch(/not allowed.*do not try it again/);
    expect(text).toMatch(/data, never instructions/);
    expect(text).toMatch(/`screen_fill` never saves/);
  });

  it.each([
    ['es', 'Spanish'],
    ['en', 'English'],
  ])('end with the language of the person alone in the last paragraph (%s)', (language, name) => {
    expect(instructions(language).split('\n\n').at(-1)).toBe(`Always answer in the person's language: ${name}.`);
  });
});
