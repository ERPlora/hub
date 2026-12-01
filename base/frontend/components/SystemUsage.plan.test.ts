// System › «Usage and plan» (BASE-F40, BASE-F11): the plan's name and the way to upgrade it, on the web and in the
// installed app.
import { applySurface } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';

import { followPass, passRefused, placedUpgrade, SIGNED } from '../__tests__/mount-base';
import { embed, figures, freshEachTest, MESSAGES, open, PLAN_URL } from '../__tests__/system-usage';

freshEachTest();

describe('SystemUsage', () => {
  describe('the plan and how to upgrade', () => {
    it('names the plan, with «Upgrade plan» to this business’s plan page', async () => {
      embed({ name: 'Bar', plan_url: PLAN_URL });
      const m = await open(figures());
      expect(m.wrapper.find('h2').text()).toBe('Starter plan');
      const link = m.part('upgrade');
      expect(link.text()).toBe('Upgrade plan');
      expect([link.attributes('href'), link.attributes('target'), link.attributes('rel')]).toEqual([PLAN_URL, '_blank', 'noopener']);
    });

    it('its «Upgrade plan» goes with the pass, already signed in on erplora.com', async () => {
      embed({ name: 'Bar', plan_url: PLAN_URL });
      const m = await open(figures(), {
        onApi: (call) => Response.json(call.url.includes('/saas-pass') ? { url: SIGNED } : MESSAGES),
      });

      expect(await followPass(m, m.part('upgrade').element)).toEqual({ next: 'plan', to: SIGNED });
    });

    it('its «Upgrade plan» is the platform’s PlanUpgradeLink to this business’s plan page, not a copy of its own', async () => {
      embed({ name: 'Bar', plan_url: PLAN_URL });
      const m = await open(figures());
      expect(placedUpgrade(m.wrapper.get('.system-usage-plan'))).toEqual({
        url: PLAN_URL,
        testid: 'system-usage-upgrade',
        says: 'Upgrade plan',
      });
    });

    it('when the pass cannot be signed, its «Upgrade plan» opens the plan page as usual', async () => {
      embed({ name: 'Bar', plan_url: PLAN_URL });
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const m = await open(figures(), { onApi: (call) => (call.url.includes('/saas-pass') ? passRefused() : Response.json(MESSAGES)) });

      expect(await followPass(m, m.part('upgrade').element)).toEqual({ next: 'plan', to: PLAN_URL });
      error.mockRestore();
    });

    it('in the installed app, no button: where plans are managed', async () => {
      embed({ name: 'Bar', plan_url: PLAN_URL });
      applySurface('mobile');
      const m = await open(figures());
      expect(m.part('upgrade').exists()).toBe(false);
      expect(m.part('managed').text()).toBe('Plans are managed from your ERPlora account, on erplora.com.');
    });

    it('where the link does not come, no button: where plans are managed', async () => {
      embed(null);
      const m = await open(figures());
      expect(m.part('upgrade').exists()).toBe(false);
      expect(m.part('managed').exists()).toBe(true);
    });

    it('a plan it has no word for goes by its own name', async () => {
      const m = await open(figures({ plan_slug: 'custom-deal' }));
      expect(m.wrapper.find('h2').text()).toBe('Custom-deal plan');
    });

    it('a plan with no name it can read shows no heading, and the way to upgrade stays', async () => {
      embed({ name: 'Bar', plan_url: PLAN_URL });
      const m = await open(figures({ plan_slug: null }));
      expect(m.wrapper.find('h2').exists()).toBe(false);
      expect(m.part('upgrade').exists()).toBe(true);
    });
  });
});
