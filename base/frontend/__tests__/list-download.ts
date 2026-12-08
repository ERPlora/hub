// A list page with the shell's «Download»: mounted by its app's helper with `exportList` a spy and its list answered
// empty, for `listQueryOf`, `offeredListTools` and `downloadList` of `@erplora/ui/testing/data-table` to look at.
import { DataTable } from '@erplora/ui/components';
import type { OpName } from '@erplora/ui/sdk';
import { provideListTools } from '@erplora/ui/testing/data-table';
import type { VueWrapper } from '@vue/test-utils';
import { vi } from 'vitest';
import type { Component } from 'vue';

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
