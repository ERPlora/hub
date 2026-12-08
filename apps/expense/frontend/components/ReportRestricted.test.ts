import { InlineFeedback, StatCard } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { mountExpense } from '../__tests__/mount-expense';
import ReportRestricted from './ReportRestricted.vue';
import ReportSection from './ReportSection.vue';

describe('ReportRestricted', () => {
  it('says the business figures are hidden, never zero, and keeps what is left to review', async () => {
    const mounted = await mountExpense(ReportRestricted, { locale: 'es' });
    await mounted.live();
    const notice = mounted.wrapper.getComponent(InlineFeedback);
    expect(notice.props()).toMatchObject({ tone: 'warning', heading: 'No tienes permiso para ver las cifras del negocio' });
    expect(notice.text()).toContain('El balance está oculto, no vale cero.');
    expect(mounted.wrapper.findAllComponents(StatCard).map((card) => card.props('testid'))).toEqual(['expense-stat-review', 'expense-stat-no-data']);
    expect(mounted.wrapper.getComponent(ReportSection).props()).toMatchObject({
      title: 'Últimos por revisar',
      to: { path: '/expense/expenses', query: { status: 'to_review', period: 'all' } },
      linkLabel: 'Abrir los gastos por revisar',
    });
    expect(mounted.params('expense.balance.summary')).toEqual([]);
    expect(mounted.params('expense.balance.breakdown')).toEqual([]);
  });
});
