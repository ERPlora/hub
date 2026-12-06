// «AnalyzeButton»: the toolbar button of a list that opens a new report with that list and the filters it has set as
// its starting data. Only for whoever may ask for reports in a business with Reports on; the chart icon alone, named
// and titled «Analyze»; it asks `reports.report.create` once, opens the new report, and tells a refusal with its reason.
import { HubIcon, type SessionMe, toastError } from '@erplora/ui/shell';
import { IonButton } from '@ionic/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { withReports, withReportsOff } from '../__tests__/analyze';
import { iconOnly, iconOnlyNamed } from '../__tests__/icon-only';
import { flush, mountBase, OWNER } from '../__tests__/mount-base';
import AnalyzeButton from './AnalyzeButton.vue';

afterEach(() => vi.restoreAllMocks());

const ANALYST = withReports(OWNER);
const REPORT = { id: 'r-7', title: '', sources: [], blocks: [] };

const mount = (over: { session?: SessionMe; props?: Record<string, unknown>; locale?: 'en' | 'es' } = {}) =>
  mountBase(AnalyzeButton, {
    session: over.session ?? ANALYST,
    locale: over.locale,
    routes: ['/reports/reports/:id'],
    props: { source: 'sales', params: { search: 'ana' }, testid: 'x-analyze', ...over.props },
    onApi: () => Response.json(REPORT, { status: 201 }),
  });
type Mounted = Awaited<ReturnType<typeof mount>>;
const button = (m: Mounted) => m.wrapper.find('[data-testid="x-analyze"]');
const created = (m: Mounted) => m.sent().filter((call) => call.method === 'POST' && call.path === '/api/reports/reports');
/** Presses «Analyze» and waits for the report: what it asked for. */
async function analyzed(m: Mounted): Promise<unknown[]> {
  await button(m).trigger('click');
  await flush();
  await flush();
  return created(m).map((call) => call.body);
}

describe('AnalyzeButton', () => {
  it('is the chart icon alone, named and titled «Analyze», in both languages', async () => {
    expect(iconOnly(button(await mount()))).toEqual(iconOnlyNamed('Analyze'));
    expect(iconOnly(button(await mount({ locale: 'es' })))).toEqual(iconOnlyNamed('Analizar'));
    expect((await mount()).wrapper.getComponent(HubIcon).props('name')).toBe('ion:trending-up-outline');
  });

  it('is not there without Reports on or without permission to ask for reports', async () => {
    const off = withReportsOff(OWNER);
    const absent = { ...ANALYST, apps: [{ label: 'sale', state: 'on' as const }] };
    const unpermitted = { ...ANALYST, permissions: OWNER.permissions };
    for (const session of [off, absent, unpermitted]) {
      const m = await mount({ session });
      expect(button(m).exists()).toBe(false);
      expect(m.wrapper.html()).not.toContain('ion-button');
    }
  });

  it('opens a new report with the list and the filters it has set, never its paging, order or empty filters', async () => {
    const params = {
      search: 'ana',
      status: 'completed',
      total_from: 0,
      payment: ['cash'],
      date_from: '',
      date_to: null,
      tags: [],
      extra: undefined,
      limit: 50,
      offset: 100,
      sort: 'created_at',
      dir: 'desc',
      descending: true,
    };
    const m = await mount({ props: { source: 'sales', params } });
    expect(await analyzed(m)).toEqual([
      { sources: [{ key: 'sales', params: { search: 'ana', status: 'completed', total_from: 0, payment: ['cash'] }, shown: ['“ana”'] }] },
    ]);
    expect(m.router.currentRoute.value.path).toBe('/reports/reports/r-7');
  });

  it('opens the report on the list’s period, with each filter and the search as the list shows them', async () => {
    const params = { date_from: '2026-12-05', date_to: '2026-12-05', payment_method_name: 'Card', search: 'ana' };
    const props = { source: 'sales', params, dates: ['date_from', 'date_to'], rolling: 'today', shown: ['Tarjeta'] };
    const m = await mount({ props, locale: 'es' });
    expect(await analyzed(m)).toEqual([
      {
        sources: [{ key: 'sales', params: { payment_method_name: 'Card', search: 'ana' }, shown: ['Tarjeta', '«ana»'] }],
        period: 'today',
      },
    ]);
  });

  it('says at most what a report keeps of each filter', async () => {
    const shown = ['x'.repeat(200), ...Array.from({ length: 20 }, (_, n) => `Filter ${n}`)];
    const [body] = (await analyzed(await mount({ props: { params: {}, shown } }))) as { sources: { shown: string[] }[] }[];
    expect(body.sources[0].shown).toHaveLength(12);
    expect(body.sources[0].shown[0]).toBe(`${'x'.repeat(119)}…`);
  });

  it('asks once and spins while the report is made', async () => {
    let answer: (response: Response) => void = () => {};
    const m = await mount();
    m.net.onApi(() => new Promise<Response>((resolve) => (answer = resolve)));
    await button(m).trigger('click');
    await button(m).trigger('click');
    await flush();
    expect(created(m)).toHaveLength(1);
    expect(button(m).find('ion-spinner').exists()).toBe(true);
    expect(m.wrapper.getComponent(IonButton).props('disabled')).toBe(true);
    answer(Response.json(REPORT, { status: 201 }));
    await flush();
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/reports/reports/r-7');
  });

  it('a refusal is told with its reason, stays on the list and can be tried again', async () => {
    const m = await mount();
    m.net.onApi(() => Response.json({ error: { code: 'permission_denied', message: 'You do not have permission to do that.' } }, { status: 403 }));
    await button(m).trigger('click');
    await flush();
    await flush();
    expect(toastError).toHaveBeenCalledWith('The report could not be opened: You do not have permission to do that.');
    expect(m.router.currentRoute.value.path).toBe('/');
    expect(button(m).find('ion-spinner').exists()).toBe(false);
    await button(m).trigger('click');
    await flush();
    expect(created(m)).toHaveLength(2);
  });

  it('is small in a list’s toolbar, and as tall as the others of a page that says so', async () => {
    expect((await mount()).wrapper.getComponent(IonButton).props('size')).toBe('small');
    expect((await mount({ props: { regular: true } })).wrapper.getComponent(IonButton).props('size')).not.toBe('small');
  });
});
