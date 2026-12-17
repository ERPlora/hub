import { describe, expect, it } from 'vitest';
import { defineComponent } from 'vue';

import { onItsList } from './list-screen';

const Page = defineComponent({ render: () => null });

describe('onItsList', () => {
  it("mounts the screen at its path, opens the stream and answers its list's first page with its rows", async () => {
    const said: unknown[] = [];
    const mounted = {
      live: async () => said.push('live'),
      result: async (operation: string, data: unknown) => said.push([operation, data]),
    };
    const screen = { page: Page, path: '/sale/departments', list: 'sale.department.list', rows: [{ id: 'd1' }] };
    const { mount } = onItsList(async (component, options) => {
      said.push([component, options]);
      return mounted;
    }, screen);

    expect(await mount({ locale: 'es' })).toBe(mounted);
    expect(said).toEqual([
      [Page, { path: '/sale/departments', locale: 'es' }],
      'live',
      ['sale.department.list', { rows: [{ id: 'd1' }], total: 1, limit: 50, offset: 0 }],
    ]);
  });

  it('a test of a link goes to the path it gives instead', async () => {
    const paths: string[] = [];
    const { mount } = onItsList(
      async (_component, options: { path: string }) => {
        paths.push(options.path);
        return { live: async () => undefined, result: async () => undefined };
      },
      { page: Page, path: '/sale/departments', list: 'sale.department.list', rows: [] },
    );
    await mount({ path: '/sale/departments?open=d9&modal=record' });
    expect(paths).toEqual(['/sale/departments?open=d9&modal=record']);
  });

  it('links to one of its records at the address the table keeps', () => {
    const { link } = onItsList(async () => ({ live: async () => undefined, result: async () => undefined }), {
      page: Page,
      path: '/sale/quick-notes',
      list: 'sale.quick_note.list',
      rows: [],
    });
    expect(link('n9')).toBe('/sale/quick-notes?open=n9&modal=record');
  });
});
