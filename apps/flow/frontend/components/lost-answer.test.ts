// A write of Automations whose answer is lost on its way (FLOW-F09, FLOW-F15, FLOW-F06, FLOW-F04): the server made it,
// the connection was cut and pressing again made a second automation, ran it twice or made a second copy. The screen
// says that it could not be confirmed, and pressing again is the same attempt, which the server answers with what the
// first made. For another automation or card, or once made, it is another attempt.
import { DataTable } from '@erplora/ui/components';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { lastOfIsAnotherAttempt } from '../../../../base/frontend/__tests__/attempts';
import type { CatalogOut } from '../operations/catalog';
import type { FlowOut } from '../operations/flows';
import { click, ionValue, mountFlow, page, settle } from '../__tests__/mount-flow';
import { SAVED_FLOW } from '../__tests__/saved-flow';
import { emptyDocument, fromFlow } from '../lib/document';
import FlowEditor from './FlowEditor.vue';
import FlowGallery from './FlowGallery.vue';
import FlowList from './FlowList.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), toastSuccess: vi.fn(async () => undefined), toastError: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
vi.mock('@erplora/ui/shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/shell')>()),
  toastSuccess: mocks.toastSuccess,
  toastError: mocks.toastError,
}));
afterEach(() => {
  mocks.confirm.mockReset();
  mocks.toastSuccess.mockClear();
  mocks.toastError.mockClear();
});

const CATALOG = { events: [{ name: 'sale.sale.completed', app: 'sale', app_name: 'Sales' }], actions: [], off_apps: [] } as unknown as CatalogOut;
const cut = () => Promise.reject(new TypeError('Failed to fetch'));
const MADE_BEFORE = 'It was already made, as it was before your latest changes.';
const reusedAnswer = (code = 'flow.attempt_key_reused'): [number, unknown] => [409, { error: { code, message: MADE_BEFORE } }];

type Mounted = Awaited<ReturnType<typeof mountFlow>>;
const keysTo = (s: Mounted, path: string) =>
  s
    .sent()
    .filter((call) => call.method === 'POST' && call.path === path)
    .map((call) => (call.body as { attempt_key?: string }).attempt_key);

describe('«Save» of a new automation whose answer is lost', () => {
  async function lostOnce(locale: 'en' | 'es' = 'en') {
    const s = await mountFlow(FlowEditor, {
      props: { tab: 'steps', draft: null, flow: null, initial: emptyDocument() },
      answers: { '/api/flow/catalog': [200, CATALOG] },
      locale,
    });
    await settle();
    const name = () => s.find('flow-editor-name').element;
    const press = async () => {
      await click(s.find('flow-editor-save').element);
      await settle();
    };
    s.net.onApi(cut);
    await ionValue(name(), 'Weekly order', 'ionInput');
    await press();
    return { ...s, press, keys: () => keysTo(s, '/api/flow/flows'), said: () => s.find('flow-editor-error').text(), change: () => ionValue(name(), 'Monthly order', 'ionInput') };
  }

  it.each([
    ['en', 'We couldn’t confirm whether the automation was created. Saving again won’t create it twice.'],
    ['es', 'No hemos podido confirmar si la automatización se creó. Si vuelves a guardar no se duplicará.'],
  ] as const)('says that it could not be confirmed (%s)', async (locale, said) => {
    expect((await lostOnce(locale)).said()).toBe(said);
  });

  it('pressed again is the same attempt, and the editor goes on with the automation the first made', async () => {
    const s = await lostOnce();
    const made = { ...SAVED_FLOW, name: 'Weekly order' };
    s.answer(201, made);
    await s.press();
    const [lost, again] = s.keys();
    expect(lost).toMatch(/^flow-[0-9a-f-]{36}$/);
    expect(again).toBe(lost);
    expect(s.wrapper.emitted('saved')?.[0]?.[0]).toEqual(made);
  });

  it('changed before pressing again, it says what the server made, and pressing once more is another attempt', async () => {
    const s = await lostOnce();
    s.answer(...reusedAnswer());
    await s.change();
    await s.press();
    expect(s.said()).toBe(MADE_BEFORE);
    await s.press();
    lastOfIsAnotherAttempt(3, s.keys(), /^flow-[0-9a-f-]{36}$/);
  });
});

describe('«Run now» whose answer is lost', () => {
  const ON = { ...SAVED_FLOW, enabled: true };

  async function lostOnce(locale: 'en' | 'es' = 'en') {
    const s = await mountFlow(FlowEditor, {
      props: { tab: 'steps', draft: null, flow: ON, initial: fromFlow(ON) },
      answers: { '/api/flow/catalog': [200, CATALOG] },
      locale,
    });
    await settle();
    mocks.confirm.mockResolvedValue(true);
    const press = async () => {
      await click(s.find('flow-editor-run').element);
      await settle();
    };
    s.net.onApi(cut);
    await press();
    return { ...s, press, keys: () => keysTo(s, '/api/flow/flows/run'), said: () => s.find('flow-editor-error').text() };
  }

  it.each([
    ['en', 'We couldn’t confirm whether the automation ran. Running it again won’t run it twice.'],
    ['es', 'No hemos podido confirmar si la automatización se ejecutó. Si vuelves a ejecutarla no se ejecutará dos veces.'],
  ] as const)('says that it could not be confirmed, not that it could not be done (%s)', async (locale, said) => {
    expect((await lostOnce(locale)).said()).toBe(said);
  });

  it('pressed again is the same attempt, which says it ran; the next run is another one', async () => {
    const s = await lostOnce();
    s.answer(200, { id: 'r1', status: 'succeeded', step_index: 1 });
    await s.press();
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Run. See it in History.');
    await s.press();
    const [lost, again, next] = s.keys();
    expect(lost).toMatch(/^flow-run-[0-9a-f-]{36}$/);
    expect(again).toBe(lost);
    expect(next).not.toBe(lost);
  });

  it('refused because the automation changed since, it says so, and pressing once more is another attempt', async () => {
    const s = await lostOnce();
    s.answer(...reusedAnswer());
    await s.press();
    expect(s.said()).toBe(MADE_BEFORE);
    await s.press();
    lastOfIsAnotherAttempt(3, s.keys(), /^flow-run-[0-9a-f-]{36}$/);
  });
});

const row = (id: string): FlowOut => ({ ...SAVED_FLOW, id, name: `Flow ${id}` });

describe('«Make a copy» whose answer is lost', () => {
  async function lostOnce(locale: 'en' | 'es' = 'en') {
    const s = await mountFlow(FlowList, { props: { catalog: CATALOG, allTotal: 2 }, locale });
    await s.live();
    await s.result('flow.flow.list', page([row('f1'), row('f2')]));
    const copy = async (id: string) => {
      s.wrapper.findComponent(DataTable as unknown as Component).vm.$emit('action', { actionId: 'duplicate', row: row(id) });
      await settle();
    };
    s.net.onApi(cut);
    await copy('f1');
    return { ...s, copy, keys: () => keysTo(s, '/api/flow/flows/duplicate') };
  }

  it.each([
    ['en', 'We couldn’t confirm whether the copy was made. Copying again won’t make it twice.'],
    ['es', 'No hemos podido confirmar si la copia se hizo. Si vuelves a copiarla no se duplicará.'],
  ] as const)('says that it could not be confirmed (%s)', async (locale, said) => {
    await lostOnce(locale);
    expect(mocks.toastError).toHaveBeenCalledWith(said);
  });

  it('copied again is the same attempt, which says it was copied', async () => {
    const s = await lostOnce();
    s.answer(201, row('f3'));
    await s.copy('f1');
    const [lost, again] = s.keys();
    expect(lost).toMatch(/^flow-copy-[0-9a-f-]{36}$/);
    expect(again).toBe(lost);
    expect(mocks.toastSuccess).toHaveBeenCalledTimes(1);
  });

  it('another automation copied after it is another attempt', async () => {
    const s = await lostOnce();
    s.answer(201, row('f3'));
    await s.copy('f2');
    const [lost, other] = s.keys();
    expect(other).not.toBe(lost);
  });
});

describe('«Use this one» whose answer is lost', () => {
  const CARDS = {
    ...CATALOG,
    events: ['customer.customer.created', 'appointment.appointment.marked_no_show'].map((name) => ({ name, app: name.split('.')[0], app_name: name.split('.')[0] })),
    actions: ['task.task.create', 'customer.note.add'].map((name) => ({ name, kind: 'command', app: name.split('.')[0], app_name: name.split('.')[0], description: '', fields: [], outputs: [] })),
  } as unknown as CatalogOut;

  async function lostOnce(locale: 'en' | 'es' = 'en') {
    const s = await mountFlow(FlowGallery, { props: { catalog: CARDS, flows: [], openCard: null }, locale });
    const use = async (card: string) => {
      if (!s.find(`flow-card-panel-${card}`).exists()) await click(s.find(`flow-card-open-${card}`).element);
      await click(s.find(`flow-card-use-${card}`).element);
      await settle();
    };
    s.net.onApi(cut);
    await use('welcome');
    return { ...s, use, keys: () => keysTo(s, '/api/flow/flows'), said: () => s.find('flow-card-error-welcome').text() };
  }

  it.each([
    ['en', 'We couldn’t confirm whether the automation was created. Using it again won’t create it twice.'],
    ['es', 'No hemos podido confirmar si la automatización se creó. Si vuelves a usarla no se duplicará.'],
  ] as const)('says that it could not be confirmed, inside the card (%s)', async (locale, said) => {
    expect((await lostOnce(locale)).said()).toBe(said);
  });

  it('used again is the same attempt, and hands over the automation the first made', async () => {
    const s = await lostOnce();
    const made = { ...SAVED_FLOW, id: 'f9', gallery_card: 'welcome' };
    s.answer(201, made);
    await s.use('welcome');
    const [lost, again] = s.keys();
    expect(lost).toMatch(/^flow-[0-9a-f-]{36}$/);
    expect(again).toBe(lost);
    expect(s.wrapper.emitted('created')).toEqual([[made]]);
  });

  it('another card used after it is another attempt', async () => {
    const s = await lostOnce();
    s.answer(201, { ...SAVED_FLOW, id: 'f9', gallery_card: 'noShow' });
    await s.use('noShow');
    const [lost, other] = s.keys();
    expect(other).not.toBe(lost);
  });
});
