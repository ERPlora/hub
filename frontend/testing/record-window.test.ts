// The tests every list of the Hub runs for the record it opens in a window at an address of its own, run here over a
// stand-in list: a few rows, «New», «Edit», and a window that only whoever may change categories opens.
import { DataTable, FormModal, useRecordWindow } from '@erplora/ui/components';
import { useLiveClient } from '@erplora/ui/sdk';
import { type SessionMe, useSession } from '@erplora/ui/shell';
import { afterEach, describe } from 'vitest';
import { defineComponent } from 'vue';

import { type Answers, memoryRouter, mountInShell, overBase } from '../../base/frontend/__tests__/mount-in-shell';
import { itOpensItsRecordAtItsAddress } from './record-window';

afterEach(() => {
  document.body.innerHTML = '';
});

interface Row {
  id: string;
  name: string;
}

const ROWS: Row[] = [
  { id: 'c1', name: 'Hair' },
  { id: 'c2', name: 'Colour' },
];
const session = (permissions: string[]): SessionMe => ({ user: { id: 'u1', label: 'Ana' }, permissions, menu: [], apps: [], language: 'en' });
const MAY_CHANGE = session(['service.view_category', 'service.change_category']);
const READER = session(['service.view_category']);

const ItemWindow = defineComponent({
  components: { FormModal },
  props: { item: { type: Object, default: null }, open: { type: Boolean, default: false } },
  emits: ['update:open'],
  template: `<FormModal :open="open" title="Category" testid="item-form" :copy-link="!!item"
    :phone-layout="item ? 'fullscreen' : 'sheet'" @update:open="$emit('update:open', $event)" />`,
});

const ListScreen = defineComponent({
  components: { DataTable, ItemWindow },
  setup() {
    const can = useSession();
    const client = useLiveClient();
    const win = useRecordWindow<Row>({
      rows: () => ROWS,
      read: (id) => client.api.call('service.category.get', { id }) as Promise<unknown> as Promise<Row>,
      readError: () => 'Could not load it.',
      allowed: () => can.can('service.change_category'),
    });
    return { win, rows: ROWS, columns: [{ key: 'name', label: 'Name' }], actions: [{ id: 'edit', label: 'Edit', icon: 'create-outline' }] };
  },
  template: `<DataTable v-model:record="win.record.value" testid="items" route-query row-clickable addable :rows="rows"
      :columns="columns" :actions="actions" @row-click="win.show" @action="({ row }) => win.show(row)" @add="win.create()" />
    <ItemWindow v-model:open="win.open.value" :item="win.shown.value" />`,
});

describe('itOpensItsRecordAtItsAddress, over a list that does it', () => {
  itOpensItsRecordAtItsAddress<Row>({
    mount: (options: { path?: string; session?: SessionMe; answers?: Answers }) =>
      mountInShell(ListScreen, options, { path: '/items', session: MAY_CHANGE, messages: overBase({}, {}), router: memoryRouter() }),
    rows: ROWS,
    elsewhere: { id: 'c9', name: 'Nails' },
    detail: '/api/service/categories/detail',
    link: (id) => `/items?open=${id}&modal=record`,
    window: ItemWindow,
    prop: 'item',
    reader: READER,
  });
});
