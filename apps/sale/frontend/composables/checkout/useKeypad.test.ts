// The keypad of the charge sheet: what it holds, typed in the business's money and read as cents.
import { describe, expect, it } from 'vitest';
import { effectScope, ref } from 'vue';

import type { Money } from '../../lib/format';
import { useKeypad } from './useKeypad';

function setup(money: Money | undefined = { currency: 'EUR', decimals: 2 }) {
  const moneyRef = ref(money);
  const keypad = effectScope().run(() => useKeypad(moneyRef))!;
  const type = (...keys: string[]) => keys.forEach((key) => keypad.press(key));
  return { keypad, moneyRef, type };
}

describe('useKeypad', () => {
  it('reads what is typed as cents of the business’s money, and C clears it', () => {
    const { keypad, type } = setup();
    type('1', '2', '.', '5');
    expect(keypad.typed.value).toBe(1250);
    type('C');
    expect(keypad.typed.value).toBe(0);
  });

  it('types yen without decimals; while the money is unknown, two', () => {
    const { keypad, moneyRef, type } = setup(undefined);
    type('1', '5');
    expect(keypad.typed.value).toBe(1500);
    moneyRef.value = { currency: 'JPY', decimals: 0 };
    expect(keypad.typed.value).toBe(15);
    type('.', '5');
    expect(keypad.typed.value).toBe(155);
  });

  it('holds an amount brought back to it; primed, the next key replaces it instead of extending it', () => {
    const { keypad, type } = setup();
    keypad.hold(2000, true);
    expect(keypad.typed.value).toBe(2000);
    type('3');
    expect(keypad.typed.value).toBe(300);
    type('5');
    expect(keypad.typed.value).toBe(3500);
    keypad.hold(0);
    expect(keypad.typed.value).toBe(0);
  });
});
