// Test helper of the flow app's pages and components: `mountInShell` with its catalogues over base's and the shared
// assistant's (as the shell merges them: the assistant's card speaks with their words), the automations and its people.
import { assistantMessages } from '@erplora/ui/components';
import type { SessionMe } from '@erplora/ui/shell';
import type { Component } from 'vue';

import { type BusinessMountOptions, mountInShell } from '../../../../base/frontend/__tests__/mount-in-shell';
import baseEn from '../../../../base/frontend/locale/en.json';
import baseEs from '../../../../base/frontend/locale/es.json';
import en from '../locale/en.json';
import es from '../locale/es.json';
import type { CatalogEventOut, CatalogOut } from '../../../../frontend/generated/operation-types/flow';
import type { Step } from '../lib/document';

/** A catalog with one action, Tasks' «Create a task», which leaves its «Number». */
export const TASK_CATALOG = { events: [], actions: [{ name: 'task.task.create', kind: 'command', app: 'task', app_name: 'Tasks', description: '', fields: [], outputs: ['number'] }] } as unknown as CatalogOut;

/** The same, with the values of the priority «Create a task» leaves and their words. */
const PRIORITY = [
  { value: 'low', label: 'Low' },
  { value: 'high', label: 'High' },
];
export const TASK_LISTS = { ...TASK_CATALOG, actions: [{ ...TASK_CATALOG.actions[0], outputs: ['number', 'priority'], output_choices: { priority: PRIORITY } }] } as CatalogOut;

/** «A WhatsApp message comes in», whose app lists the values of its direction and source, in `language` as the server
 *  says them. */
export function whatsappReceived(language: 'en' | 'es' = 'en'): CatalogEventOut {
  const words = {
    en: ['WhatsApp inbox', 'From the customer', 'From the business', 'Live', 'History'],
    es: ['Bandeja de WhatsApp', 'Del cliente', 'Del negocio', 'En vivo', 'Historial'],
  }[language];
  return {
    name: 'whatsapp_inbox.message.received',
    app: 'whatsapp_inbox',
    app_name: words[0],
    choices: {
      direction: [
        { value: 'inbound', label: words[1] },
        { value: 'outbound', label: words[2] },
      ],
      source: [
        { value: 'live', label: words[3] },
        { value: 'history', label: words[4] },
      ],
    },
    data: null,
  };
}

/** «A sale is charged», whose app lists the kinds of document, where the document comes from, the day of the week and the
 *  business's payment methods by the name a sale keeps, in `language` as the server says them. */
export function saleCharged(language: 'en' | 'es' = 'en'): CatalogEventOut {
  const words = { en: ['Sales', 'Ticket', 'Invoice', 'POS sale', 'Friday', 'Cash', 'Card'], es: ['Ventas', 'Tique', 'Factura', 'Venta del TPV', 'Viernes', 'Efectivo', 'Tarjeta'] }[language];
  return {
    name: 'sale.sale.completed',
    app: 'sale',
    app_name: words[0],
    choices: {
      document_type: [
        { value: 'ticket', label: words[1] },
        { value: 'invoice', label: words[2] },
      ],
      'source.type': [{ value: 'sale', label: words[3] }],
      weekday: [{ value: 4, label: words[4] }],
      payment_method_name: [
        { value: 'Cash', label: words[5] },
        { value: 'Card', label: words[6] },
      ],
    },
    data: null,
  };
}

/** One step that creates a task: what a later value names as «1. Create a task › …». */
export const TASK_STEPS: Step[] = [{ id: 's1', kind: 'command', operation: 'task.task.create', params: {} }];

/** Owner or admin: `flow.*` (apps.py `role_permissions`). */
export const OWNER: SessionMe = {
  user: { id: '1', label: 'Marta' },
  permissions: ['flow.view', 'flow.manage'],
  menu: [],
  apps: [],
  language: 'en',
};

/** Someone who may look but not change (no role has it alone; a test of the read-only screen). */
export const VIEWER: SessionMe = { ...OWNER, permissions: ['flow.view'] };

export async function mountFlow(component: Component, options: BusinessMountOptions = {}) {
  return mountInShell(component, options, {
    path: '/flow/automations',
    session: OWNER,
    messages: { en: { ...assistantMessages.en, ...baseEn, ...en }, es: { ...assistantMessages.es, ...baseEs, ...es } },
  });
}

export * from '../../../../base/frontend/__tests__/mount-in-shell';
