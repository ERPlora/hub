// System › «Usage and plan» (BASE-F40): the line at the top that says whether to upgrade, also while the assistant
// answers and when something could not be read.
import { describe, expect, it } from 'vitest';

import type { AssistantUsage } from '../operations/usage';
import { flush, mountBase } from '../__tests__/mount-base';
import { FELL_SHORT, figures, freshEachTest, FULL_FILES, MESSAGES, NEAR_FILES, OP, open, WHATSAPP } from '../__tests__/system-usage';
import SystemUsage from './SystemUsage.vue';

freshEachTest();

/** An answer of erplora.com the test gives when it wants. */
function heldAnswer(): { promise: Promise<Response>; resolve: (answer: Response) => void } {
  let resolve: (answer: Response) => void = () => {};
  const promise = new Promise<Response>((given) => {
    resolve = given;
  });
  return { promise, resolve };
}

describe('SystemUsage', () => {
  describe('the line at the top', () => {
    it('with room: «Your plan is enough», in green', async () => {
      const m = await open(figures());
      expect(m.part('verdict').attributes('data-tone')).toBe('success');
      expect(m.part('verdict').text()).toContain('Your plan is enough');
    });

    it('files from 80 %: «You should upgrade», in amber, with its motive', async () => {
      const m = await open(figures({ files: NEAR_FILES }));
      expect(m.part('verdict').attributes('data-tone')).toBe('warning');
      expect(m.part('verdict').text()).toContain('You should upgrade: you are almost out of space for files');
    });

    it('files full: «You have to upgrade», in red', async () => {
      const m = await open(figures({ files: FULL_FILES }));
      expect(m.part('verdict').attributes('data-tone')).toBe('danger');
      expect(m.part('verdict').text()).toContain('You have to upgrade: no more files fit');
    });

    it('capacity that fell short when a bigger plan helps: red', async () => {
      const m = await open(figures({ connections: FELL_SHORT }));
      expect(m.part('verdict').attributes('data-tone')).toBe('danger');
      expect(m.part('verdict').text()).toContain('You have to upgrade: your business runs out of capacity at its busiest moments');
    });

    it('the assistant’s messages, near and spent, once they answer', async () => {
      const near = await open(figures(), { assistant: { ...MESSAGES, used: 240 } });
      expect(near.part('verdict').text()).toContain("You should upgrade: the assistant's messages are almost spent this month");
      near.wrapper.unmount();
      const spent = await open(figures(), { assistant: { ...MESSAGES, used: 300 } });
      expect(spent.part('verdict').attributes('data-tone')).toBe('danger');
      expect(spent.part('verdict').text()).toContain("You have to upgrade: the assistant's messages are spent this month");
    });

    it('an app’s messages, near and spent', async () => {
      const near = await open(figures({ meters: [{ ...WHATSAPP, used: 120 }] }));
      expect(near.part('verdict').text()).toContain('You should upgrade: WhatsApp messages are almost spent this month');
      near.wrapper.unmount();
      const spent = await open(figures({ meters: [{ ...WHATSAPP, used: 150 }] }));
      expect(spent.part('verdict').attributes('data-tone')).toBe('danger');
      expect(spent.part('verdict').text()).toContain('You have to upgrade: WhatsApp messages are spent this month');
    });

    it('people, devices and apps at their limit stay green, and say so under the line', async () => {
      const m = await open(figures({ people: { used: 5, limit: 5 }, devices: { used: 3, limit: 3 } }));
      expect(m.part('verdict').attributes('data-tone')).toBe('success');
      expect(m.part('verdict').text()).toContain('Your plan is enough');
      expect(m.part('verdict').text()).toContain('People and Devices at the limit: to add more, upgrade the plan.');
      expect(m.row('people').text()).toContain('Full');
    });

    it('at their limit under an amber line it says only the motive', async () => {
      const m = await open(figures({ people: { used: 5, limit: 5 }, files: NEAR_FILES }));
      expect(m.part('verdict').text()).not.toContain('at the limit');
    });
  });

  describe('the line at the top, when not everything could be read', () => {
    it('while the assistant answers it never says green, and it does not flicker from green to red', async () => {
      const answer = heldAnswer();
      const m = await open(figures(), { assistant: answer.promise });
      expect(m.part('verdict').attributes('data-tone')).toBe('neutral');
      expect(m.part('verdict').text()).toContain('Checking your plan…');
      expect(m.part('verdict').text()).not.toContain('Your plan is enough');
      expect(m.part('verdict-retry').exists()).toBe(false);

      answer.resolve(Response.json({ ...MESSAGES, used: 300 }));
      await flush();
      await flush();
      expect(m.part('verdict').attributes('data-tone')).toBe('danger');
      expect(m.part('verdict').text()).toContain("You have to upgrade: the assistant's messages are spent this month");
    });

    it('with the assistant answering room, it goes from checking to green', async () => {
      const answer = heldAnswer();
      const m = await open(figures(), { assistant: answer.promise });
      expect(m.part('verdict').attributes('data-tone')).toBe('neutral');

      answer.resolve(Response.json(MESSAGES));
      await flush();
      await flush();
      expect(m.part('verdict').attributes('data-tone')).toBe('success');
    });

    it('with the assistant down it never says green: not everything could be checked, with «Retry»', async () => {
      const m = await open(figures(), { assistant: 'failed' });
      expect(m.part('verdict').attributes('data-tone')).toBe('neutral');
      expect(m.part('verdict').text()).toContain('We could not check everything');
      expect(m.part('verdict').text()).not.toContain('Your plan is enough');
      expect(m.part('verdict-retry').text()).toBe('Retry');
    });

    it('«Retry» asks again: checking meanwhile, and the answer decides', async () => {
      let answer: AssistantUsage | null = null;
      const asked: string[] = [];
      const m = await mountBase(SystemUsage, {
        onApi: ({ url }) => {
          asked.push(url);
          return answer
            ? Response.json(answer)
            : Response.json({ error: { code: 'base.assistant_unavailable', message: 'No' } }, { status: 503 });
        },
      });
      const call = await m.live();
      await m.result(call, OP, figures());
      await flush();
      await flush();
      const verdict = () => m.wrapper.get('[data-testid="system-usage-verdict"]');
      expect(verdict().text()).toContain('We could not check everything');
      expect(asked).toHaveLength(1);

      answer = { ...MESSAGES, used: 300 };
      await m.wrapper.get('[data-testid="system-usage-verdict-retry"]').trigger('click');
      expect(verdict().text()).toContain('Checking your plan…');
      await flush();
      await flush();
      expect(asked).toHaveLength(2);
      expect(verdict().attributes('data-tone')).toBe('danger');
      expect(m.wrapper.find('[data-testid="system-usage-verdict-retry"]').exists()).toBe(false);
    });

    it('with an app that could not be read it never says green', async () => {
      const m = await open(figures({ meters: [{ ...WHATSAPP, used: null, limit: null, available: false }] }));
      expect(m.part('verdict').attributes('data-tone')).toBe('neutral');
      expect(m.part('verdict').text()).toContain('We could not check everything');
      expect(m.part('verdict-retry').exists()).toBe(true);
    });

    it('a motive is still true with the assistant down: it is said, with no «Retry»', async () => {
      const m = await open(figures({ files: FULL_FILES }), { assistant: 'failed' });
      expect(m.part('verdict').attributes('data-tone')).toBe('danger');
      expect(m.part('verdict').text()).toContain('You have to upgrade: no more files fit');
      expect(m.part('verdict-retry').exists()).toBe(false);
    });

    it('a plan with no assistant or no WhatsApp has nothing left to check: green', async () => {
      const m = await open(figures({ meters: [{ ...WHATSAPP, used: 0, limit: 0 }] }), { assistant: { ...MESSAGES, used: 0, limit: 0 } });
      expect(m.part('verdict').attributes('data-tone')).toBe('success');
      expect(m.part('verdict').text()).toContain('Your plan is enough');
    });

    it('«at the limit» is said only under the green line', async () => {
      const m = await open(figures({ people: { used: 5, limit: 5 } }), { assistant: 'failed' });
      expect(m.part('verdict').text()).not.toContain('at the limit');
      expect(m.row('people').text()).toContain('Full');
    });

    it('lo dice en español', async () => {
      const checking = await open(figures(), { assistant: 'waiting', locale: 'es' });
      expect(checking.part('verdict').text()).toContain('Comprobando tu plan…');
      checking.wrapper.unmount();
      const failed = await open(figures(), { assistant: 'failed', locale: 'es' });
      expect(failed.part('verdict').text()).toContain('No hemos podido comprobarlo todo');
      expect(failed.part('verdict-retry').text()).toBe('Reintentar');
    });
  });
});
