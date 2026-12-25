// The figures of a session (CASH_REGISTER-F11, F16): one list, painted by the detail and printed by the
// X/Z report, so the screen and the paper never say different things. Every amount is the server's; a
// figure the server withholds (a blind count) is left out or «—», never computed here. What another app records
// (Tips, CASH_REGISTER-F18) goes in its own lines, named by the server, just before the expected.
import type { SessionOut } from '../operations/sessions';
import type { AppLine } from '../operations/app-lines';
import { formatMoney, formatSignedMoney, type Money } from './money';
import { whoDidIt } from '../../../../base/frontend/lib/who-acted';

type Translate = (key: string, named?: Record<string, unknown>) => string;

export interface SummaryItem {
  key: string;
  label: string;
  value: string;
}

/** The figures of `session` in the reader's language; `date` writes a date and time. */
export function summaryItems(
  session: SessionOut,
  t: Translate,
  locale: string,
  date: (iso: string | null) => string,
  money?: Money,
): SummaryItem[] {
  const s = session.summary;
  const closed = session.status === 'closed';
  const amount = (cents: number | null) => formatMoney(cents, locale, money);
  const item = (key: string, value: string): SummaryItem => ({ key, label: t(`cash_register.summary.${key}`), value });
  const closedBy = !closed
    ? '—'
    : session.auto_closed
      ? t('cash_register.summary.closedAuto', { when: date(session.closed_at) })
      : t('cash_register.summary.by', { when: date(session.closed_at), who: whoDidIt(t, session.closed_by, session.closed_by_platform) });
  const items = [
    item('status', t(`cash_register.status.${session.status}`)),
    item('register', session.register_name || '—'),
    item('opened', t('cash_register.summary.by', { when: date(session.opened_at), who: whoDidIt(t, session.opened_by, session.opened_by_platform) })),
    item('closed', closedBy),
    item('movements', String(s.movement_count)),
    item('opening', amount(s.opening_balance)),
    item('sales', amount(s.total_sales)),
  ];
  if (s.cash_sales !== null) {
    items.push(item('cashSales', amount(s.cash_sales)), item('cardSales', amount(s.card_sales)));
    if ((s.other_sales ?? 0) > 0) items.push(item('otherSales', amount(s.other_sales)));
  }
  items.push(
    item('refunds', amount(s.total_refunds)),
    item('cashIn', amount(s.total_cash_in)),
    item('cashOut', amount(s.total_cash_out)),
    item('gifts', amount(s.total_gifts)),
    ...appLineItems(s.app_lines, locale, money),
    item('expected', amount(s.expected_cash)),
    item('counted', closed ? amount(s.counted) : '—'),
    item('difference', closed ? formatSignedMoney(s.difference, locale, money) : '—'),
  );
  if (session.opening_notes) items.push(item('openingNotes', session.opening_notes));
  if (session.closing_notes) items.push(item('closingNotes', session.closing_notes));
  return items;
}

/** The lines another app recorded, as the server names them, with their sign (paid out is negative). */
export function appLineItems(lines: readonly AppLine[] | null | undefined, locale: string, money?: Money): SummaryItem[] {
  return (lines ?? []).map((line, index) => ({ key: `${line.app}-${index}`, label: line.label, value: formatMoney(line.amount, locale, money) }));
}
