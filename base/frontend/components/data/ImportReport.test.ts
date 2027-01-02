import { afterEach, describe, expect, it } from 'vitest';

import { load, waitingLoad } from '../../__tests__/data-fixtures';
import { flush, mountBase } from '../../__tests__/mount-base';
import type { ImportOut } from '../../../../frontend/generated/operation-types/base';
import ImportReport from './ImportReport.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const PARTIAL: Partial<ImportOut> = {
  status: 'partial',
  retry: true,
  retry_blocked: '',
  report: {
    status: 'partial',
    dropped: ['People and their PINs'],
    apps: [
      {
        id: 'inventory',
        label: 'Inventory',
        status: 'partial',
        reason: '',
        datasets: [
          {
            key: 'inventory.product',
            label: 'Products',
            rows: 12,
            status: 'partial',
            created: 10,
            already: 1,
            failed: 1,
            problems: ['«Cola»: the price is not valid'],
          },
        ],
      },
      { id: 'table', label: 'Tables', status: 'already', reason: '', datasets: [] },
      { id: 'kitchen', label: 'Kitchen', status: 'inactive', reason: '', datasets: [] },
      { id: 'weird', label: 'Weird', status: 'exploded' as never, reason: '', datasets: [] },
    ],
  },
};

async function report(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  return mountBase(ImportReport, { props: { load: load(), ...props }, locale, path: '/settings#data', routes: ['/settings'] });
}

const pills = (m: Awaited<ReturnType<typeof report>>) =>
  m.wrapper.findAll('[data-testid="report-app"]').map((row) => [row.attributes('data-id'), row.get('.status-pill, [data-testid="report-app-status"]').text()]);

describe('ImportReport', () => {
  it('says everything went in, app by app, part by part', async () => {
    const m = await report();
    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('Everything went in.');
    expect(pills(m)).toEqual([['inventory', 'Applied']]);
    expect(m.wrapper.text()).toContain('Products · 12 new rows · 0 were already there · 0 failed');
    expect(m.wrapper.find('[data-testid="report-retry"]').exists()).toBe(false);
  });

  it('says each figure in singular for one row and in plural for more, whatever the part (hub#2596)', async () => {
    const part = (label: string, created: number, already: number, failed: number) => ({
      key: `inventory.${label}`, label, rows: created + already + failed, status: 'partial' as const, created, already, failed, problems: [],
    });
    const counted = load({
      report: {
        status: 'partial',
        dropped: [],
        apps: [{ id: 'inventory', label: 'Inventory', status: 'partial', reason: '', datasets: [part('Categories', 1, 2, 1), part('Products', 2, 1, 3)] }],
      },
    });
    const lines = async (locale: 'en' | 'es') => {
      const m = await report({ load: counted }, locale);
      const texts = m.wrapper.findAll('.report-dataset .data-row-detail').map((line) => line.text());
      m.wrapper.unmount();
      return texts;
    };
    expect(await lines('en')).toEqual([
      'Categories · 1 new row · 2 were already there · 1 failed',
      'Products · 2 new rows · 1 was already there · 3 failed',
    ]);
    expect(await lines('es')).toEqual([
      'Categories · 1 fila nueva · 2 ya estaban · 1 con error',
      'Products · 2 filas nuevas · 1 ya estaba · 3 con error',
    ]);
  });

  it('paints each status in words; one it does not know as «Failed» with its own text', async () => {
    const m = await report({ load: load(PARTIAL) }, 'es');
    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('No todo entró.');
    expect(pills(m)).toEqual([
      ['inventory', 'Aplicado en parte'],
      ['table', 'Ya lo tenías'],
      ['kitchen', 'App desactivada'],
      ['weird', 'Falló'],
    ]);
    expect(m.wrapper.get('[data-id="weird"]').text()).toContain('exploded');
    expect(m.wrapper.text()).toContain('«Cola»: the price is not valid');
    expect(m.wrapper.get('[data-testid="report-dropped"]').text()).toContain('People and their PINs');
  });

  it('says why an app of the blueprint could not be turned on', async () => {
    const refused: Partial<ImportOut> = {
      ...PARTIAL,
      report: {
        status: 'partial',
        dropped: [],
        apps: [
          { id: 'kitchen', label: 'Kitchen', status: 'inactive', reason: 'You have reached the 1-app limit of your plan.', datasets: [] },
          { id: 'table', label: 'Tables', status: 'inactive', reason: '', datasets: [] },
        ],
      },
    };
    const m = await report({ load: load(refused) });
    expect(m.wrapper.get('[data-id="kitchen"] [data-testid="report-app-reason"]').text()).toBe(
      'You have reached the 1-app limit of your plan.',
    );
    expect(m.wrapper.find('[data-id="table"] [data-testid="report-app-reason"]').exists()).toBe(false);
  });

  it('says what waits for its app comes by itself, with no retry to press and a way out (hub#609)', async () => {
    const m = await report({ load: waitingLoad() });
    expect(m.wrapper.get('[data-testid="report-waiting"]').text()).toContain('comes in by itself');
    expect(m.wrapper.find('[data-testid="report-status"]').exists()).toBe(false);
    expect(pills(m)).toEqual([['service', 'Being set up']]);
    expect(m.wrapper.get('[data-id="service"] [data-testid="report-app-status"]').classes()).toContain('status-pill--busy');
    expect(m.wrapper.get('[data-id="service"] [data-testid="report-app-reason"]').text()).toBe('Why, in words.');
    expect(m.wrapper.find('[data-testid="report-retry"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="report-retry-blocked"]').exists()).toBe(false);
    expect(m.wrapper.get('[data-testid="report-home"]').text()).toBe('Go to Home');
  });

  it('says it in Spanish too, and on the last import it opens with', async () => {
    const m = await report({ load: waitingLoad(), unfinished: true }, 'es');
    expect(m.wrapper.get('[data-testid="report-waiting"]').text()).toContain('entrará solo');
    expect(m.wrapper.find('[data-testid="report-unfinished"]').exists()).toBe(false);
    expect(pills(m)).toEqual([['service', 'Preparándose']]);
  });

  it('an app that could not be set up says so with its reason, and the retry is there', async () => {
    const m = await report({ load: waitingLoad('setup_failed') }, 'es');
    expect(m.wrapper.find('[data-testid="report-waiting"]').exists()).toBe(false);
    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('No todo entró.');
    expect(pills(m)).toEqual([['service', 'No se ha podido preparar']]);
    expect(m.wrapper.get('[data-id="service"] [data-testid="report-app-status"]').classes()).not.toContain('status-pill--busy');
    expect(m.wrapper.get('[data-id="service"] [data-testid="report-app-reason"]').text()).toBe('Why, in words.');
    expect(m.wrapper.find('[data-testid="report-retry"]').exists()).toBe(true);
    // The report can be long: the failure is named at its top, not only on its row.
    expect(m.wrapper.get('[data-testid="report-failing"]').text()).toContain('Services');
  });

  it('names no failure when no app failed', async () => {
    const m = await report({ load: waitingLoad() });
    expect(m.wrapper.find('[data-testid="report-failing"]').exists()).toBe(false);
  });

  it('heads the last unfinished import with its name and date', async () => {
    const m = await report({ load: load(PARTIAL), unfinished: true });
    expect(m.wrapper.get('[data-testid="report-unfinished"]').text()).toMatch(
      /This is the report of your last import of Restaurant \(.*2026.*\)\. Not everything went in\./,
    );
  });

  it('retries what is missing, says it works meanwhile and why it failed', async () => {
    const m = await report({ load: load(PARTIAL) });
    await m.wrapper.get('[data-testid="report-retry"]').trigger('click');
    expect(m.wrapper.emitted('retry')).toHaveLength(1);
    await m.wrapper.setProps({ retrying: true });
    const button = m.wrapper.get('[data-testid="report-retry"]');
    expect(button.text()).toBe('Retrying…');
    expect((button.element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
    expect(button.find('ion-spinner[slot="start"]').exists()).toBe(true);
    await m.wrapper.setProps({ retrying: false, retryError: 'The catalogue is gone.' });
    expect(m.wrapper.get('[data-testid="report-retry"]').find('ion-spinner').exists()).toBe(false);
    expect(m.wrapper.get('[data-testid="report-retry-error"]').text()).toContain('The retry failed: The catalogue is gone.');
  });

  it('cannot retry a file uploaded by hand nor a template whose version is gone, and says why', async () => {
    const file = await report({ load: load({ ...PARTIAL, retry: false, retry_blocked: 'file', source: 'file' }) });
    const button = file.wrapper.get('[data-testid="report-retry"]');
    expect((button.element as HTMLElement & { disabled?: boolean }).disabled).toBe(true);
    expect(file.wrapper.get('[data-testid="report-retry-blocked"]').text()).toContain('uploaded by hand');
    file.wrapper.unmount();
    const gone = await report({ load: load({ ...PARTIAL, retry: false, retry_blocked: 'version_gone' }) });
    expect(gone.wrapper.get('[data-testid="report-retry-blocked"]').text()).toContain('no longer in the catalogue');
  });

  it('goes back to the templates, or to the Home', async () => {
    const m = await report();
    await m.wrapper.get('[data-testid="report-templates"]').trigger('click');
    expect(m.wrapper.emitted('templates')).toHaveLength(1);
    await m.wrapper.get('[data-testid="report-home"]').trigger('click');
    await flush();
    expect(m.router.currentRoute.value.path).toBe('/');
  });
});
