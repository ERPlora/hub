// The DataTable of a mounted list page of Invoicing: its props, its rows, the events it emits and its query failing.
import { DataTable } from '@erplora/ui/components';
import type { OpName } from '@erplora/ui/sdk';
import type { Component } from 'vue';

import { errorFrame, flush, type MountedInvoice } from './mount-invoice';

export function liveTable(m: MountedInvoice, rowTestid: string) {
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll(`[data-testid="${rowTestid}"]`);
  async function emit(name: string, ...args: unknown[]) {
    table().vm.$emit(name, ...args);
    await flush();
  }
  /** The list query `op` fails on the stream with `code` (the harness words it «msg <code>»). */
  async function fail(op: OpName, code = 'invoice.boom') {
    m.net.lastStream().push(errorFrame(m.subId(op), code));
    await flush();
  }
  return { table, prop, rows, emit, fail };
}
