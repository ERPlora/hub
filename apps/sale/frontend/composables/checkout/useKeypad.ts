// The keypad of the charge sheet: what it holds, typed in the business's money (its decimals; two while it is unknown)
// and read as cents. An amount brought back to it can be primed, so the next key replaces it instead of extending it.
import { computed, type MaybeRefOrGetter, shallowRef, toValue } from 'vue';

import { centsToTyped, pushKey, typedCents } from '../../lib/checkout/tender';
import { type Money, moneyDecimals } from '../../lib/format';

export function useKeypad(money: MaybeRefOrGetter<Money | undefined>) {
  const text = shallowRef('');
  const primed = shallowRef(false);
  const decimals = (): number => moneyDecimals(toValue(money));
  const typed = computed(() => typedCents(text.value, decimals()));

  function press(key: string): void {
    text.value = pushKey(primed.value ? '' : text.value, key, decimals());
    primed.value = false;
  }

  /** Holds `cents` (0: nothing) as the text the keypad reads. */
  function hold(cents: number, primedNext = false): void {
    text.value = cents ? centsToTyped(cents, decimals()) : '';
    primed.value = primedNext;
  }

  return { typed, press, hold };
}
