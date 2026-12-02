// An amount in cents written in the business's money (`useBusinessMoney`) and the page's language, live: what a screen
// of the till writes from its script. No amount, or a business that has not said its money yet, is a dash.
import { formatMoney, useBusinessMoney } from '../lib/format';
import { useLocale } from './useT';

export function useMoneyText(): (cents: number | null | undefined) => string {
  const locale = useLocale();
  const business = useBusinessMoney();
  return (cents) => formatMoney(cents, locale.value, business.value);
}
