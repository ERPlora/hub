// A list page with the shell's «Download»: mounted by its app's helper with `exportList` a spy and its list answered
// empty, for `listQueryOf`, `offeredListTools` and `downloadList` of `@erplora/ui/testing/data-table` to look at.
import { DataTable, type DataTableExportRequest } from '@erplora/ui/components';
import type { OpName } from '@erplora/ui/sdk';
import { provideListTools } from '@erplora/ui/testing/data-table';
import type { VueWrapper } from '@vue/test-utils';
import { vi } from 'vitest';
import type { Component } from 'vue';

import { filterTexts } from '../lib/filter-texts';
import { page } from './mount-in-shell';

interface Mounted {
  wrapper: VueWrapper;
  live(): Promise<unknown>;
  result(op: OpName, data: unknown): Promise<void>;
}

type Mount<M extends Mounted> = (screen: Component, options: { path: string; provide: Record<string | symbol, unknown> }) => Promise<M>;

export async function mountWithDownload<M extends Mounted>(mount: Mount<M>, screen: Component, list: { path: string; op: OpName }) {
  const exportList = vi.fn(async () => {});
  const m = await mount(screen, { path: list.path, provide: provideListTools({ exportList }) });
  await m.live();
  await m.result(list.op, page([]));
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  return { ...m, table, exportList };
}

/** What the heading of the file says the list was filtered by, in English: its days too, which «Analyze» makes the
 *  report's period instead. The thin spaces of a range of days come as plain ones. */
export function filtersSaid(request: DataTableExportRequest): string[] {
  return filterTexts(request.filterColumns, request.filters, { locale: 'en', t: (key) => key, days: true }).map((text) => text.replace(/\s/g, ' '));
}
