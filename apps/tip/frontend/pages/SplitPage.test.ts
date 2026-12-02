// Tips → Distribution (TIP-F08 to TIP-F10; WORKBOOK «Pantallas · Reparto»): under «Tips», among the sections of whoever
// manages them, «Rules» to begin with and «Preview» a tap away.
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { flush, tabsOf } from '../../../../base/frontend/__tests__/mount-in-shell';
import { MANAGER, mountTip, onTheTwentyFifth } from '../__tests__/mount-tip';
import SplitPreview from '../components/SplitPreview.vue';
import SplitRules from '../components/SplitRules.vue';
import SplitPage from './SplitPage.vue';

onTheTwentyFifth();

async function setup(locale: 'en' | 'es' = 'en') {
  const m = await mountTip(SplitPage, { path: '/tip/split', locale, session: MANAGER });
  await m.live();
  async function view(value: string) {
    m.find('tip-split-view').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value } }));
    await flush();
  }
  /** What a segment button says (Ionic renders its label inside). */
  const label = (value: string) => m.find(`tip-split-view-${value}`).element.innerHTML.replace(/<[^>]+>/g, '').trim();
  return { ...m, view, label };
}

describe('SplitPage', () => {
  it('sits under «Tips», among the sections of whoever manages them', async () => {
    const { wrapper } = await setup();
    expect(wrapper.findComponent(AppPage).props('title')).toBe('Tips');
    expect(tabsOf(wrapper)).toEqual([
      ['tips', 'Tips'],
      ['split', 'Distribution'],
      ['report', 'Report'],
      ['settings', 'Settings'],
      ['mine', 'My tips'],
    ]);
  });

  it('opens on the rules, and the preview is a tap away', async () => {
    const s = await setup();
    expect((s.find('tip-split-view').element as unknown as { value: string }).value).toBe('rules');
    expect([s.label('rules'), s.label('preview')]).toEqual(['Rules', 'Preview']);
    expect([s.wrapper.findComponent(SplitRules).exists(), s.wrapper.findComponent(SplitPreview).exists()]).toEqual([true, false]);
    await s.view('preview');
    expect([s.wrapper.findComponent(SplitRules).exists(), s.wrapper.findComponent(SplitPreview).exists()]).toEqual([false, true]);
    expect(s.params('tip.policy.preview')).toEqual([{ day: '2026-11-25' }]);
    await s.view('nonsense');
    expect((s.find('tip-split-view').element as unknown as { value: string }).value).toBe('preview');
    expect(s.wrapper.findComponent(SplitPreview).exists()).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await setup('es');
    expect([s.label('rules'), s.label('preview')]).toEqual(['Reglas', 'Vista previa']);
    expect(s.find('tip-split-view').attributes('aria-label')).toBe('Qué ver');
  });
});
