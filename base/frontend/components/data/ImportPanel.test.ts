import { FilePicker } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { load, summary, template, waitingLoad } from '../../__tests__/data-fixtures';
import { accessibleName, EMPLOYEE, flush, mountBase } from '../../__tests__/mount-base';
import type { ImportOut } from '../../../../frontend/generated/operation-types/base';
import { SESSION_CHANGED } from '../../lib/access';
import { BLUEPRINT_FILE } from '../../lib/data';
import BlueprintReview from './BlueprintReview.vue';
import ImportPanel from './ImportPanel.vue';
import ImportReport from './ImportReport.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

type Calls = { url: string; body: unknown }[];

function api(answers: Record<string, () => Response>, calls: Calls) {
  return async ({ url, init }: { url: string; init: RequestInit }) => {
    calls.push({ url, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const path = url.split('?')[0];
    return answers[path]?.() ?? Response.json({ error: { code: 'not_found', message: 'nope' } }, { status: 404 });
  };
}

const refused = (message: string) => () =>
  Response.json({ error: { code: 'invalid_payload', message } }, { status: 422 });

const UNFINISHED: ImportOut = load({
  status: 'partial',
  retry: true,
  retry_blocked: '',
  report: { status: 'partial', dropped: [], apps: [{ id: 'table', label: 'Tables', status: 'failed', reason: '', datasets: [] }] },
});

async function panel(answers: Record<string, () => Response> = {}, imports: { imports: ImportOut[]; unfinished: ImportOut | null } = { imports: [], unfinished: null }) {
  const calls: Calls = [];
  const m = await mountBase(ImportPanel, { path: '/settings#data', routes: ['/settings'], onApi: api(answers, calls) });
  const call = await m.live();
  await m.result(call, 'base.import.list', imports);
  await m.result(call, 'base.blueprint.list', { templates: [template('restaurant.es')], empty: true });
  return { ...m, call, calls };
}

async function settle() {
  for (let i = 0; i < 4; i += 1) await flush();
}

type Panel = Awaited<ReturnType<typeof panel>>;

/** A tap on the element `testid`, and what it sets off. */
async function press(m: Panel, testid: string): Promise<void> {
  await m.wrapper.get(`[data-testid="${testid}"]`).trigger('click');
  await settle();
}

/** The panel past its review: the template chosen and imported, the import answered by `answer`. */
async function importAnswered(answer: () => Response, imports?: { imports: ImportOut[]; unfinished: ImportOut | null }) {
  const m = await panel({ '/api/settings/data/blueprints/inspect': () => Response.json(summary()), '/api/settings/data/blueprints/import': answer }, imports);
  await press(m, 'templates-row-restaurant.es-use');
  await press(m, 'review-import');
  return m;
}

/** The panel past its review, the import answered with `row`. */
function imported(row: ImportOut, imports?: { imports: ImportOut[]; unfinished: ImportOut | null }) {
  return importAnswered(() => Response.json(row), imports);
}

/** «Templates» on the report goes back to the catalogue. */
async function expectBackToTheCatalogue(m: Panel): Promise<void> {
  await press(m, 'report-templates');
  expect(m.wrapper.find('[data-testid="templates-row"]').exists()).toBe(true);
}

describe('ImportPanel', () => {
  it('to a person who does not administer the hub, says only an administrator can, and asks nothing', async () => {
    const m = await mountBase(ImportPanel, { session: EMPLOYEE });
    expect(m.wrapper.text()).toContain('Only an administrator can see and import templates.');
    expect(m.client.stream.subscriptions('base.blueprint.list')).toEqual([]);
    expect(m.client.stream.subscriptions('base.import.list')).toEqual([]);
  });

  it('offers the catalogue and «Upload from file»', async () => {
    const m = await panel();
    expect(m.wrapper.get('h3').text()).toBe('Choose what to load');
    const upload = m.wrapper.get('[data-testid="import-upload"]');
    // The upload icon alone: «Upload from file» is its name and its tooltip.
    expect([upload.text(), accessibleName(upload.element), upload.attributes('title')]).toEqual(['', 'Upload from file', 'Upload from file']);
    expect(m.wrapper.find('[data-testid="templates-row"]').exists()).toBe(true);
  });

  it('«Upload from file» opens a file picker titled like the button, for one copy', async () => {
    const m = await panel();
    const picker = m.wrapper.findComponent(FilePicker);
    expect([picker.props('title'), picker.props('accept'), picker.props('multiple'), picker.props('testid')]).toEqual([
      'Upload from file',
      `${BLUEPRINT_FILE.extension},${BLUEPRINT_FILE.mime}`,
      false,
      'import-file',
    ]);
    const opened = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);
    try {
      await press(m, 'import-upload');
      expect(opened.mock.contexts).toEqual([m.wrapper.get('[data-testid="import-file"]').element]);
    } finally {
      opened.mockRestore();
    }
  });

  it('a template: reviews it, imports the apps ticked and shows the report', async () => {
    const m = await panel({
      '/api/settings/data/blueprints/inspect': () => Response.json(summary()),
      '/api/settings/data/blueprints/import': () => Response.json(load()),
    });
    await press(m, 'templates-row-restaurant.es-use');
    expect(m.calls.at(-1)).toEqual({ url: '/api/settings/data/blueprints/inspect', body: { template: 'restaurant.es' } });
    expect(m.wrapper.find('[data-testid="review"]').exists()).toBe(true);
    await press(m, 'review-import');
    expect(m.calls.at(-1)).toEqual({
      url: '/api/settings/data/blueprints/import',
      body: { template: 'restaurant.es', apps: ['inventory', 'customer'] },
    });
    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('Everything went in.');
    await expectBackToTheCatalogue(m);
  });

  it('reads the session again after a load or a retry: the apps it turned on reach the menu', async () => {
    let read = 0;
    const count = () => (read += 1);
    window.addEventListener(SESSION_CHANGED, count);
    try {
      const m = await panel(
        {
          '/api/settings/data/blueprints/inspect': () => Response.json(summary()),
          '/api/settings/data/blueprints/import': () => Response.json(load({ id: 'again' })),
        },
        { imports: [UNFINISHED], unfinished: UNFINISHED },
      );
      await press(m, 'report-retry');
      expect(read).toBe(1);
      await press(m, 'report-templates');
      await press(m, 'templates-row-restaurant.es-use');
      expect(read).toBe(1); // reviewing writes nothing
      await press(m, 'review-import');
      expect(read).toBe(2);
    } finally {
      window.removeEventListener(SESSION_CHANGED, count);
    }
  });

  it('an import refused does not read the session again', async () => {
    let read = 0;
    const count = () => (read += 1);
    window.addEventListener(SESSION_CHANGED, count);
    try {
      await importAnswered(refused('The app refused it.'));
      expect(read).toBe(0);
    } finally {
      window.removeEventListener(SESSION_CHANGED, count);
    }
  });

  it('a template that cannot be read says why and stays on the choice', async () => {
    const m = await panel({ '/api/settings/data/blueprints/inspect': refused('This template is not in the catalogue.') });
    await press(m, 'templates-row-restaurant.es-use');
    expect(m.wrapper.get('[data-testid="import-read-error"]').text()).toContain(
      'The file could not be read: This template is not in the catalogue.',
    );
    expect(m.wrapper.find('[data-testid="templates-row"]').exists()).toBe(true);
  });

  it('a file: reads it in base64 and reviews it; one over 20 MB is refused before it is sent', async () => {
    const m = await panel({ '/api/settings/data/blueprints/inspect': () => Response.json(summary({ source: 'file' })) });
    const input = m.wrapper.get('[data-testid="import-file"]').element as HTMLInputElement;
    // The file the assistant's panel also takes (HUB_ASSISTANT.toolFiles): one list for both.
    expect(input.accept.split(',')).toEqual([BLUEPRINT_FILE.extension, BLUEPRINT_FILE.mime]);
    // What the page writes in the input's value: a file input only takes '' (emptied for the same file again).
    const written: string[] = [];
    Object.defineProperty(input, 'value', { get: () => 'C:\\fakepath\\chosen.zip', set: (value: string) => void written.push(value), configurable: true });
    // INVENTORY-F33: 20 MB, so 300 photos of its own fit (base.blueprint.MAX_FILE_BYTES).
    const big = new File([new Uint8Array(4)], 'big.blueprint.zip');
    Object.defineProperty(big, 'size', { value: 20 * 1024 * 1024 + 1 });
    Object.defineProperty(input, 'files', { value: [big], configurable: true });
    input.dispatchEvent(new Event('change'));
    await settle();
    // The same words as the assistant's panel when a copy attached there is larger (base.data.import.fileTooBig).
    expect(m.wrapper.get('[data-testid="import-read-error"]').text()).toContain('The file could not be read: the file is larger than 20 MB.');
    expect(m.calls).toEqual([]);
    const small = new File([new Uint8Array([80, 75, 3, 4])], 'mine.blueprint.zip');
    Object.defineProperty(input, 'files', { value: [small], configurable: true });
    input.dispatchEvent(new Event('change'));
    await settle();
    expect(m.calls.at(-1)).toEqual({ url: '/api/settings/data/blueprints/inspect', body: { file_base64: 'UEsDBA==' } });
    expect(m.wrapper.find('[data-testid="review"]').exists()).toBe(true);
    // The same file can be chosen again after an error: the input is emptied each time.
    expect(written).toEqual(['', '']);
  });

  it('an import refused stays on the review with the reason', async () => {
    const m = await importAnswered(refused('The app refused it.'));
    expect(m.wrapper.get('[data-testid="review-error"]').text()).toContain('The import failed: The app refused it.');
  });

  it('the report follows the load live: what waited for its app comes in without pressing anything (hub#609)', async () => {
    const waiting = waitingLoad();
    const m = await imported(waiting);
    expect(m.wrapper.find('[data-testid="report-waiting"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-testid="report-retry"]').exists()).toBe(false);

    // The list the load's row comes in, as the worker's event re-runs it: nothing was pressed.
    await m.result(m.call, 'base.import.list', { imports: [load({ id: waiting.id })], unfinished: null }, 2);
    await settle();

    expect(m.wrapper.find('[data-testid="report-waiting"]').exists()).toBe(false);
    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('Everything went in.');
  });

  it('the report stays on the load it answered until the list has it', async () => {
    const another = load({ id: '0192f0aa-0000-7000-8000-0000000000ff', name: 'Another', status: 'failed' });
    const m = await imported(load(), { imports: [another], unfinished: null });
    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('Everything went in.');
  });

  it('the last import that still waits opens first and, once it comes in, says so instead of jumping to the catalogue', async () => {
    const waiting = waitingLoad();
    const m = await panel({}, { imports: [waiting], unfinished: waiting });
    expect(m.wrapper.find('[data-testid="report-waiting"]').exists()).toBe(true);

    await m.result(m.call, 'base.import.list', { imports: [load({ id: waiting.id })], unfinished: null }, 2);
    await settle();

    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('Everything went in.');
    expect(m.wrapper.find('[data-testid="report-unfinished"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="templates-row"]').exists()).toBe(false);
  });

  it('the last import whose app could not be set up is named as such, and stays when the app manages by itself', async () => {
    const failing = waitingLoad('setup_failed');
    const m = await panel({}, { imports: [failing], unfinished: failing });
    expect(m.wrapper.find('[data-testid="report-unfinished"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-testid="report-failing"]').exists()).toBe(true);

    await m.result(m.call, 'base.import.list', { imports: [load({ id: failing.id })], unfinished: null }, 2);
    await settle();

    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('Everything went in.');
    expect(m.wrapper.find('[data-testid="templates-row"]').exists()).toBe(false);
  });

  it('«Import» tapped twice in a row imports once and shows the report of that one load', async () => {
    let answer: (response: Response) => void = () => undefined;
    const m = await panel({
      '/api/settings/data/blueprints/inspect': () => Response.json(summary()),
      '/api/settings/data/blueprints/import': () => new Promise<Response>((resolve) => (answer = resolve)) as unknown as Response,
    });
    const imports = () => m.calls.filter((call) => call.url === '/api/settings/data/blueprints/import');
    await press(m, 'templates-row-restaurant.es-use');
    // Two taps before Vue or Ionic paint anything in between, the second one straight to the panel.
    const button = m.wrapper.get('[data-testid="review-import"]').element;
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    m.wrapper.findComponent(BlueprintReview).vm.$emit('import', ['table']);
    await settle();
    expect(imports()).toHaveLength(1);
    answer(Response.json(load({ id: 'first' })));
    await settle();
    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('Everything went in.');
  });

  it('«Retry» tapped twice in a row retries once', async () => {
    let answer: (response: Response) => void = () => undefined;
    const m = await panel(
      { '/api/settings/data/blueprints/import': () => new Promise<Response>((resolve) => (answer = resolve)) as unknown as Response },
      { imports: [UNFINISHED], unfinished: UNFINISHED },
    );
    const retries = () => m.calls.filter((call) => call.url === '/api/settings/data/blueprints/import');
    const button = m.wrapper.get('[data-testid="report-retry"]').element;
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    m.wrapper.findComponent(ImportReport).vm.$emit('retry');
    await settle();
    expect(retries()).toHaveLength(1);
    answer(Response.json(load({ id: 'again' })));
    await settle();
    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('Everything went in.');
  });

  it('opens with the last import that did not go in whole, retries it and goes on to the catalogue', async () => {
    const m = await panel(
      { '/api/settings/data/blueprints/import': () => Response.json(load({ id: 'again' })) },
      { imports: [UNFINISHED], unfinished: UNFINISHED },
    );
    expect(m.wrapper.find('[data-testid="report-unfinished"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-testid="templates-row"]').exists()).toBe(false);
    await press(m, 'report-retry');
    expect(m.calls.at(-1)).toEqual({ url: '/api/settings/data/blueprints/import', body: { retry_of: UNFINISHED.id } });
    expect(m.wrapper.get('[data-testid="report-status"]').text()).toContain('Everything went in.');
    await expectBackToTheCatalogue(m);
  });
});
