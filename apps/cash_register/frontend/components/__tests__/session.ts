// A closed session as `cash_register.session.get` answers it: the fixture of the detail's components. `TIPS` are the
// lines another app (Tips) records in a session, as its summary names them.
import type { SessionOut } from '../../operations/sessions';
import type { AppLine } from '../../operations/app-lines';

export const TIPS: AppLine[] = [
  { app: 'tip', label: 'Tips in cash', amount: 500 },
  { app: 'tip', label: 'Tips by card', amount: 700 },
  { app: 'tip', label: 'Tips paid out', amount: -200 },
];

export const SESSION: SessionOut = {
  id: 's1',
  number: 'S-261014-0001',
  business_day: '2026-10-14',
  status: 'closed',
  register_id: 'r1',
  register_name: 'Bar',
  opened_at: '2026-10-14T08:00:00Z',
  opened_by: 'ana',
  opened_by_platform: false,
  opening_balance: 10000,
  closed_at: '2026-10-14T20:00:00Z',
  closed_by: 'luis',
  closed_by_platform: false,
  closing_balance: 9950,
  expected_balance: 10000,
  difference: -50,
  auto_closed: false,
  expected_hidden: false,
  auto_close_due: false,
  opening_notes: 'Morning',
  closing_notes: 'Short by 50 cents',
  summary: {
    movement_count: 3,
    opening_balance: 10000,
    total_sales: 450,
    cash_sales: 300,
    card_sales: 150,
    other_sales: 0,
    total_refunds: 0,
    total_cash_in: 0,
    total_cash_out: 300,
    total_gifts: 40,
    app_lines: [],
    expected_cash: 10000,
    counted: 9950,
    difference: -50,
  },
};
