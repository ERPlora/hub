import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { errorFrame, flush, mountBase, rowButtonNames, subId } from '../../__tests__/mount-base';
import { template } from '../../__tests__/data-fixtures';
import TemplateCatalog from './TemplateCatalog.vue';
import { layOutPhone } from '../../../../frontend/testing/table-box';

/** Types into the table's search box, as the person does (the DataTable's own harness). */
async function type(root: Element, value: string): Promise<void> {
  const bar = root.parentElement?.querySelector('ion-searchbar') as unknown as HTMLElement & { value?: string };
  bar.value = value;
  bar.dispatchEvent(new CustomEvent('ionInput', { detail: { value } }));
  await flush();
  await flush();
}

afterEach(() => {
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

async function catalog(props: Record<string, unknown> = {}, locale: 'en' | 'es' = 'en') {
  const m = await mountBase(TemplateCatalog, { props, locale });
  const call = await m.live();
  return { ...m, call };
}

describe('TemplateCatalog', () => {
  it('each template’s «Use template» tells a screen reader which template it is', async () => {
    const m = await catalog();
    await m.result(m.call, 'base.blueprint.list', { templates: [template('restaurant.es'), template('hair_salon.es')], empty: true });
    const names = ['restaurant.es', 'hair_salon.es'].map((key) => rowButtonNames(m.wrapper.element, `templates-row-${key}`));
    expect(names).toEqual([{ use: 'Use template: Restaurant' }, { use: 'Use template: Hair salon' }]);
  });

  it('says it is loading until the catalogue arrives', async () => {
    const m = await catalog();
    expect(m.wrapper.get('[data-testid="templates-loading"]').text()).toContain('Loading templates…');
  });

  it('lists each template by its name, with its description, country by name, version and what it brings, with no language: the server gives them in the business\'s', async () => {
    const m = await catalog({}, 'es');
    await m.result(m.call, 'base.blueprint.list', { templates: [template('restaurant.es')], empty: true });
    expect(columnHeaders(m.wrapper)).toEqual(['Nombre', 'Descripción', 'País', 'Versión', 'Trae']);
    expect(rowCells(m.wrapper, 'restaurant.es')).toEqual(['Restaurant', 'A restaurant.es ready to use', 'España', 'Versión 1', 'Products · 12']);
  });

  it.each([
    ['en', 'Version 1'],
    ['es', 'Versión 1'],
  ] as const)('says the version in words, not as a bare number (%s)', async (locale, said) => {
    const m = await catalog({}, locale);
    await m.result(m.call, 'base.blueprint.list', { templates: [template('restaurant.es')], empty: true });
    expect(rowCells(m.wrapper, 'restaurant.es')[3]).toBe(said);
  });

  it('on a phone keeps the name, its country and «Use template»; what it brings and the rest open under the row', async () => {
    // «It brings» does not fit beside the name even alone, so the country, which does, stays with it (hub#5428).
    layOutPhone();
    const m = await catalog();
    await m.result(m.call, 'base.blueprint.list', { templates: [template('restaurant.es')], empty: true });
    expect(columnHeaders(m.wrapper)).toEqual(['Name', 'Country']);
    expect(m.wrapper.find('[data-testid="templates-row-restaurant.es-use"]').exists()).toBe(true);
    expect(await openRow(m.wrapper, 'restaurant.es')).toEqual({
      Description: 'A restaurant.es ready to use',
      Version: 'Version 1',
      'It brings': 'Products · 12',
    });
  });

  it('emits the template chosen with «Use template», and spins on it while it is read', async () => {
    const m = await catalog();
    await m.result(m.call, 'base.blueprint.list', { templates: [template('restaurant.es'), template('hair_salon.es')], empty: true });
    await m.wrapper.get('[data-testid="templates-row-hair_salon.es-use"]').trigger('click');
    expect(m.wrapper.emitted('use')).toEqual([[expect.objectContaining({ key: 'hair_salon.es' })]]);
    await m.wrapper.setProps({ busy: 'hair_salon.es' });
    const use = m.wrapper.get('[data-testid="templates-row-hair_salon.es-use"]').element as HTMLElement & { disabled?: boolean };
    expect(use.disabled).toBe(true);
  });

  it('finds templates by name or by the apps they bring, and says when none matches', async () => {
    const m = await catalog();
    await m.result(m.call, 'base.blueprint.list', {
      templates: [template('restaurant.es'), template('hair_salon.es', { apps: [{ id: 'appointment', label: 'Citas' }] })],
      empty: true,
    });
    await type(m.wrapper.element, 'citas');
    expect(m.wrapper.findAll('[data-testid="templates-row"]').map((r) => r.attributes('data-id'))).toEqual(['hair_salon.es']);
    await type(m.wrapper.element, 'pizza');
    expect(m.wrapper.text()).toContain('No template matches your search.');
  });

  it('says when there is no template for the business', async () => {
    const m = await catalog();
    await m.result(m.call, 'base.blueprint.list', { templates: [], empty: true });
    expect(m.wrapper.text()).toContain('There are no templates for your business yet.');
  });

  it('says the catalogue could not be read, that a file can still be imported, and retries', async () => {
    const m = await catalog();
    m.call.push(errorFrame(subId(m.client, 'base.blueprint.list'), 'internal'));
    await flush();
    expect(m.wrapper.text()).toContain('The templates could not be loaded right now. You can still import a file.');
    expect(m.wrapper.find('[data-testid="templates-retry"]').exists()).toBe(true);
  });

  it('says it could not load, with Retry, when the server answers the live connection with an error before the catalogue came', async () => {
    const m = await mountBase(TemplateCatalog, { locale: 'en' });
    m.net.refuseLive(() => new Response('Service unavailable', { status: 503 }));
    await m.clock.advance(150);
    await flush();
    expect(m.wrapper.find('[data-testid="templates-loading"]').exists()).toBe(false);
    expect(m.wrapper.find('[data-testid="templates-retry"]').exists()).toBe(true);
  });
});
