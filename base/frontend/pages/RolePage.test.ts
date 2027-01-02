import { CopyLinkButton } from '@erplora/ui/components';
import { AppPage, unsavedOn } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { errorFrame, flush, ionChecked, mountBase, OWNER, subId } from '../__tests__/mount-base';
import { inOutlet, itReleasesOnLeave } from '../__tests__/page-view';
import type { RoleDetailOut } from '../../../frontend/generated/operation-types/base';
import RolePage from './RolePage.vue';

function employee(fields: Partial<RoleDetailOut> = {}): RoleDetailOut {
  return {
    key: 'hub_employee',
    label: 'Empleado',
    description: '',
    origin: 'basic',
    members: 2,
    to_review: false,
    mine: false,
    apps: [
      {
        app: 'base',
        name: 'El negocio',
        permissions: [{ permission: 'base.view_home', phrase: 'Ver el Inicio y sus paneles', state: 'on', approvable: false, to_review: false }],
      },
      {
        app: 'sale',
        name: 'Ventas / TPV',
        permissions: [
          { permission: 'sale.take_payment', phrase: 'Cobrar', state: 'on', approvable: false, to_review: false },
          { permission: 'sale.void_sale', phrase: 'Anular una venta', state: 'approval', approvable: true, to_review: false },
          { permission: 'sale.view_all_sales', phrase: 'Ver las ventas de todos', state: 'off', approvable: false, to_review: false },
        ],
      },
      {
        app: 'sensitive',
        name: 'Datos sensibles',
        permissions: [{ permission: 'base.view_costs', phrase: 'Ver costes', state: 'off', approvable: false, to_review: false }],
      },
    ],
    ...fields,
  };
}

async function open(options: Parameters<typeof mountBase>[1] = {}, page: Component = RolePage) {
  const m = await mountBase(page, { path: '/employees/roles/hub_employee', routes: ['/employees', '/employees/roles/:role'], ...options });
  const call = await m.live();
  return { ...m, call };
}

function line(m: Awaited<ReturnType<typeof open>>, permission: string) {
  return m.wrapper.get(`[data-testid="role-permission-${permission}"]`);
}

afterEach(() => {
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

describe('RolePage', () => {
  it('follows the role of the address live', async () => {
    const m = await open();
    expect(m.client.stream.subscriptions('base.role.detail').map((sub) => sub.params)).toEqual([{ role: 'hub_employee' }]);
  });

  it('says what it is loading until the role arrives', async () => {
    const m = await open({ locale: 'es' });
    expect(m.wrapper.get('[data-testid="role-loading"]').text()).toContain('Cargando lo que permite este rol…');
  });

  it('app by app, each phrase with what the role does with it, in the business’s language', async () => {
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.role.detail', employee());

    expect(m.wrapper.findAll('[data-testid^="role-app-"]').map((app) => app.find('h2').text())).toEqual([
      'El negocio',
      'Ventas / TPV',
      'Datos sensibles',
    ]);
    expect(line(m, 'sale.void_sale').text()).toContain('Anular una venta');
    expect(line(m, 'sale.void_sale').text()).toContain('Con aprobación');
    expect(line(m, 'sale.take_payment').text()).toContain('Permitido');
    expect(line(m, 'sale.view_all_sales').text()).toContain('No');
    expect(m.wrapper.get('[data-testid="role-members"]').text()).toBe('Personas con este rol: 2');
  });

  it('a role the business made goes by its own name, and says nothing of erplora.com', async () => {
    const m = await open({ locale: 'es' });
    await m.result(m.call, 'base.role.detail', employee({ key: '0199aaaa-0000-7000-8000-000000000001', label: 'Cajero', origin: 'own' }));
    expect(m.wrapper.text()).toContain('Cajero');
    expect(m.wrapper.text()).not.toContain('erplora.com');
  });

  it('in English too', async () => {
    const m = await open();
    await m.result(m.call, 'base.role.detail', employee());
    expect(line(m, 'sale.void_sale').text()).toContain('With approval');
    expect(line(m, 'sale.take_payment').text()).toContain('Allowed');
    expect(m.wrapper.get('[data-testid="role-members"]').text()).toBe('People with this role: 2');
  });

  it('each state has its own tone', async () => {
    const m = await open();
    await m.result(m.call, 'base.role.detail', employee());
    const tone = (permission: string) => line(m, permission).find('[data-testid="role-state"]').attributes('data-tone');
    expect([tone('sale.take_payment'), tone('sale.void_sale'), tone('sale.view_all_sales')]).toEqual(['success', 'warning', 'neutral']);
  });

  it('is read only: nothing to switch, save or change', async () => {
    const m = await open();
    await m.result(m.call, 'base.role.detail', employee());
    expect(m.wrapper.findAll('ion-toggle, ion-checkbox, ion-select, ion-input')).toHaveLength(0);
    // The only button is the bar's «Back»; the panels have none.
    expect(m.wrapper.findAll('[data-testid^="role-app-"] ion-button, [data-testid^="role-app-"] button')).toHaveLength(0);
  });

  it('the business’s own is adjusted there by who manages the roles, and only read by anyone else', async () => {
    const own = employee({ key: '0199aaaa-0000-7000-8000-000000000001', label: 'Cajero', origin: 'own' });
    const manages = { ...OWNER, permissions: [...OWNER.permissions, 'base.manage_roles'] };
    const m = await open({ locale: 'es', session: manages });
    await m.result(m.call, 'base.role.detail', own);
    expect(m.wrapper.find('[data-testid="role-switch-sale.take_payment"]').exists()).toBe(true);
    expect(m.wrapper.find('[data-testid="role-save"]').exists()).toBe(true);

    const other = await open({ locale: 'es' });
    await other.result(other.call, 'base.role.detail', own);
    expect(other.wrapper.find('[data-testid="role-save"]').exists()).toBe(false);
    expect(line(other, 'sale.take_payment').text()).toContain('Permitido');
  });

  it('a role of its own with permissions left to review asks nothing on leaving until something is changed', async () => {
    const own = employee({ key: '0199aaaa-0000-7000-8000-000000000001', label: 'Cajero', origin: 'own', to_review: true });
    const m = await open({ locale: 'es', session: { ...OWNER, permissions: [...OWNER.permissions, 'base.manage_roles'] } });
    await m.result(m.call, 'base.role.detail', own);
    const holds = () => unsavedOn(m.wrapper.findComponent(AppPage).element);
    expect(m.wrapper.find('[data-testid="role-review"]').exists()).toBe(true);
    expect(holds()).toBe(false);

    await ionChecked(m.wrapper.get('[data-testid="role-switch-sale.take_payment"]').element, false);
    expect(holds()).toBe(true);
  });

  it('the role that rules over who manages the roles is only read by them, and says who changes it', async () => {
    const mine = employee({ key: '0199aaaa-0000-7000-8000-000000000001', label: 'Personas', origin: 'own', mine: true });
    const m = await open({ locale: 'es', session: { ...OWNER, permissions: [...OWNER.permissions, 'base.manage_roles'] } });
    await m.result(m.call, 'base.role.detail', mine);
    expect(m.wrapper.find('[data-testid="role-save"]').exists()).toBe(false);
    expect(m.wrapper.findAll('ion-toggle')).toHaveLength(0);
    expect(line(m, 'sale.take_payment').text()).toContain('Permitido');
    expect(m.wrapper.get('[data-testid="role-mine"]').text()).toBe('Nadie se cambia su propio rol: pídeselo a alguien por encima de ti.');

    const other = await open({ locale: 'es' });
    await other.result(other.call, 'base.role.detail', mine);
    expect(other.wrapper.find('[data-testid="role-mine"]').exists()).toBe(false);
  });

  it('a basic role is only read, also by who manages the roles', async () => {
    const m = await open({ session: { ...OWNER, permissions: [...OWNER.permissions, 'base.manage_roles'] } });
    await m.result(m.call, 'base.role.detail', employee());
    expect(m.wrapper.find('[data-testid="role-save"]').exists()).toBe(false);
    expect(m.wrapper.findAll('ion-toggle')).toHaveLength(0);
  });

  it('a role that is not one of the five, or a page that cannot be read, says so', async () => {
    const m = await open({ locale: 'es' });
    m.call.push(errorFrame(subId(m.client, 'base.role.detail'), 'base.role_not_found'));
    await flush();
    expect(m.wrapper.get('[data-testid="role-not-found"]').text()).toContain('Este rol no existe en este negocio.');

    const other = await open({ locale: 'es' });
    other.call.push(errorFrame(subId(other.client, 'base.role.detail'), 'server_error'));
    await flush();
    expect(other.wrapper.get('[data-testid="role-error"]').text()).toContain('No se pudo cargar lo que permite este rol.');
    expect(other.wrapper.get('[data-testid="role-error"]').text()).toContain('Reintentar');
    const reconnect = vi.spyOn(other.client.stream, 'reconnect');
    await other.wrapper.get('[data-testid="role-error"] ion-button').trigger('click');
    expect(reconnect).toHaveBeenCalledTimes(1);
  });

  it('the role carries «Copy link» in the bar once read: what it allows is at its own address', async () => {
    const m = await open();
    expect(m.wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
    await m.result(m.call, 'base.role.detail', employee());
    expect(m.wrapper.findComponent(AppPage).findComponent(CopyLinkButton).attributes('data-testid')).toBe('role-copy-link');
    const gone = await open();
    gone.call.push(errorFrame(subId(gone.client, 'base.role.detail'), 'base.role_not_found'));
    await flush();
    expect(gone.wrapper.findComponent(CopyLinkButton).exists()).toBe(false);
  });
});

describe('RolePage: a role of its own adjusted and discarded on the way out', () => {
  // The editor is a part of the page, so the page is mounted as the outlet renders it, to hear when it leaves the view.
  itReleasesOnLeave(async () => {
    const m = await open({ session: { ...OWNER, permissions: [...OWNER.permissions, 'base.manage_roles'] } }, inOutlet(RolePage));
    const outlet = m.wrapper;
    await m.result(m.call, 'base.role.detail', employee({ key: '0199aaaa-0000-7000-8000-000000000001', label: 'Cajero', origin: 'own' }));
    const take = () => outlet.get('[data-testid="role-switch-sale.take_payment"]').element as HTMLElement & { checked?: boolean };
    const name = () => (outlet.get('[data-testid="role-name"]').element as HTMLElement & { value?: string }).value;
    return {
      ...m,
      wrapper: outlet.findComponent(RolePage),
      change: () => ionChecked(take(), false),
      shown: () => [name(), take().checked],
    };
  }, 'what it allows, changed and discarded on the way out, is as saved when the role is opened again');
});
