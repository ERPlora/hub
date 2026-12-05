// What a screen offers of another app: only while that app is on in the business and the person may read it (the
// options of Modifiers in a product's sheet and in a menu's dishes, the catalog on an invoice's sheet…).
import type { SessionMe } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';
import { type ComputedRef, defineComponent, h } from 'vue';

import { mountBase, OWNER } from '../__tests__/mount-base';
import { useAppOn } from './use-app-on';

let on: ComputedRef<boolean> | undefined;

const Host = defineComponent(() => {
  on = useAppOn('modifier', 'modifier.view');
  return () => h('div');
});

async function setup(apps: SessionMe['apps'], permissions: string[]) {
  await mountBase(Host, { session: { ...OWNER, apps, permissions: [...OWNER.permissions, ...permissions] } });
  return on!;
}

describe('useAppOn', () => {
  it('is on when the app is on and the person may read it', async () => {
    expect((await setup([{ label: 'modifier', state: 'on' }], ['modifier.view'])).value).toBe(true);
  });

  it('is off when the app is off, or absent, in the business', async () => {
    expect((await setup([{ label: 'modifier', state: 'off' }], ['modifier.view'])).value).toBe(false);
    expect((await setup([], ['modifier.view'])).value).toBe(false);
  });

  it('is off when the person may not read the app', async () => {
    expect((await setup([{ label: 'modifier', state: 'on' }], [])).value).toBe(false);
  });
});
