import { afterEach, describe, expect, it } from 'vitest';

import { EMPLOYEE, errorFrame, flush, subId } from '../__tests__/mount-base';
import { openSettingsCard, posted, switchOf } from '../__tests__/settings-card';
import ApiDocsCard from './ApiDocsCard.vue';

const open = (options: Parameters<typeof openSettingsCard>[1] = {}) =>
  openSettingsCard(ApiDocsCard, { routes: ['/settings', '/api-docs'], ...options });
const toggle = (m: Parameters<typeof switchOf>[0]) => switchOf(m, 'api-docs-toggle');

afterEach(() => {
  document.body.innerHTML = '';
});

describe('ApiDocsCard', () => {
  it('follows the setting live, off by default, in the person’s language', async () => {
    const m = await open({ locale: 'es' });
    expect(m.client.stream.subscriptions('base.api_doc.settings').map((sub) => sub.params)).toEqual([{}]);
    await m.result(m.call, 'base.api_doc.settings', { docs_enabled: false, mcp_enabled: false, can_change: true });
    expect(m.wrapper.text()).toContain('Mostrar documentación de la API');
    expect(toggle(m).checked).toBe(false);
    expect(m.wrapper.find('[data-testid="api-docs-open"]').exists()).toBe(false);
  });

  it('turning it on saves it at once; on, it opens the documentation', async () => {
    const m = await open({ onApi: () => Response.json({ docs_enabled: true, mcp_enabled: false, can_change: true }) });
    await m.result(m.call, 'base.api_doc.settings', { docs_enabled: false, mcp_enabled: false, can_change: true });
    toggle(m).dispatchEvent(new CustomEvent('ionChange', { detail: { checked: true } }));
    await flush();
    expect(posted(m)).toEqual([['/api/api-docs/settings/update', { docs_enabled: true }]]);
    await m.result(m.call, 'base.api_doc.settings', { docs_enabled: true, mcp_enabled: false, can_change: true }, 2);
    expect(m.wrapper.get('[data-testid="api-docs-open"]').attributes('href')).toBe('/api-docs');
  });

  it('the connection for AI programs has its own switch, off by default, and on it gives the address to copy', async () => {
    const m = await open({ locale: 'es', onApi: () => Response.json({ docs_enabled: false, mcp_enabled: true, can_change: true }) });
    await m.result(m.call, 'base.api_doc.settings', { docs_enabled: false, mcp_enabled: false, can_change: true });
    expect(m.wrapper.text()).toContain('Conexión para asistentes de IA (MCP)');
    expect(switchOf(m, 'mcp-toggle').checked).toBe(false);
    expect(m.wrapper.find('[data-testid="mcp-address-url"]').exists()).toBe(false);
    switchOf(m, 'mcp-toggle').dispatchEvent(new CustomEvent('ionChange', { detail: { checked: true } }));
    await flush();
    expect(posted(m)).toEqual([['/api/api-docs/settings/update', { mcp_enabled: true }]]);
    await m.result(m.call, 'base.api_doc.settings', { docs_enabled: false, mcp_enabled: true, can_change: true }, 2);
    expect(m.wrapper.get('[data-testid="mcp-address-url"]').text()).toBe(`${window.location.origin}/api/mcp`);
    expect(toggle(m).checked).toBe(false);
  });

  it('the connection that cannot be saved says so and stays as it was', async () => {
    const m = await open({ onApi: () => Response.json({ error: { code: 'internal_error', message: 'x' } }, { status: 500 }) });
    await m.result(m.call, 'base.api_doc.settings', { docs_enabled: true, mcp_enabled: false, can_change: true });
    switchOf(m, 'mcp-toggle').dispatchEvent(new CustomEvent('ionChange', { detail: { checked: true } }));
    await flush();
    expect(m.wrapper.text()).toContain('Could not save the change.');
    expect(switchOf(m, 'mcp-toggle').checked).toBe(false);
  });

  it('whoever does not run the business sees it disabled, and why', async () => {
    const m = await open({ session: EMPLOYEE });
    await m.result(m.call, 'base.api_doc.settings', { docs_enabled: true, mcp_enabled: false, can_change: false });
    expect(toggle(m).disabled).toBe(true);
    expect(switchOf(m, 'mcp-toggle').disabled).toBe(true);
    expect(m.wrapper.text()).toContain('Only who runs the business can change it.');
  });

  it('a change that cannot be saved says so and keeps the saved value', async () => {
    const m = await open({ onApi: () => Response.json({ error: { code: 'internal_error', message: 'x' } }, { status: 500 }) });
    await m.result(m.call, 'base.api_doc.settings', { docs_enabled: false, mcp_enabled: false, can_change: true });
    toggle(m).dispatchEvent(new CustomEvent('ionChange', { detail: { checked: true } }));
    await flush();
    expect(m.wrapper.text()).toContain('Could not save the change.');
    expect(toggle(m).checked).toBe(false);
  });

  it('a setting that cannot be read says so with «Retry»', async () => {
    const m = await open();
    m.call.push(errorFrame(subId(m.client, 'base.api_doc.settings'), 'internal_error'));
    await flush();
    expect(m.wrapper.text()).toContain('Could not load the setting.');
    expect(m.wrapper.find('[data-testid="api-docs-retry"]').exists()).toBe(true);
  });
});
