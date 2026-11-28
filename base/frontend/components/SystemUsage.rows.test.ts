// System › «Usage and plan» (BASE-F40): the rows of what the plan includes, its capacity, and what no plan limits.
import { describe, expect, it } from 'vitest';

import { flush } from '../__tests__/mount-base';
import {
  embed,
  FELL_SHORT,
  FIGURES,
  figures,
  freshEachTest,
  GB,
  MESSAGES,
  NEAR_FILES,
  OP,
  open,
  PLAN_URL,
  TOP_PLAN,
  WHATSAPP,
} from '../__tests__/system-usage';

freshEachTest();

describe('SystemUsage', () => {
  describe('what the plan includes', () => {
    it('goes from the fullest down, with capacity last', async () => {
      const m = await open(figures({ files: NEAR_FILES, meters: [WHATSAPP] }));
      expect(m.part('included-heading').text()).toBe('What your plan includes');
      const order = m.wrapper.findAll('[data-testid^="system-usage-row-"]').map((row) => row.attributes('data-testid'));
      expect(order).toEqual(
        ['files', 'apps', 'people', 'assistant', 'devices', 'whatsapp_inbox', 'capacity'].map((id) => `system-usage-row-${id}`),
      );
    });

    it('says each figure, with a bar in the line’s colour and its pill', async () => {
      const m = await open(figures({ files: NEAR_FILES, meters: [WHATSAPP] }));
      expect(m.row('files').text()).toContain('Files');
      expect(m.row('files').text()).toContain('4.2 GB of 5 GB');
      expect(m.row('files').text()).toContain('Close');
      expect(m.row('files').text()).toContain('Measured on Oct 30, 2026');
      expect(m.row('files').get('.usage-meter').attributes('data-tone')).toBe('warning');
      expect(m.row('files').get('[role="progressbar"]').attributes('aria-valuenow')).toBe('84');
      expect(m.row('apps').text()).toContain('7 of 10');
      expect(m.row('people').text()).toContain('3 of 5');
      expect(m.row('devices').text()).toContain('1 of 3');
      expect(m.row('assistant').text()).toContain('120 of 300 a month');
      expect(m.row('whatsapp_inbox').text()).toContain('WhatsApp');
      expect(m.row('whatsapp_inbox').text()).toContain('40 of 150 a month');
    });

    it('below 80 % the bar stays green, whatever the meter would say by itself at 79 %', async () => {
      const m = await open(figures({ files: { ...FIGURES.files, bytes: 3.95 * GB, percent: 79, status: 'within' } }));
      expect(m.row('files').get('.usage-meter').attributes('data-tone')).toBe('success');
    });

    it('at their limit: «Full» and still green', async () => {
      const m = await open(figures({ devices: { used: 1, limit: 1 } }));
      expect(m.row('devices').text()).toContain('Full');
      expect(m.row('devices').get('.usage-meter').attributes('data-tone')).toBe('success');
    });

    it('with no limit: «No limit» and no bar', async () => {
      const m = await open(figures({ people: { used: 3, limit: null } }));
      expect(m.row('people').text()).toContain('3 · No limit');
      expect(m.row('people').find('[role="progressbar"]').exists()).toBe(false);
    });

    it('files before the first night: when the first figure comes, no bar', async () => {
      const m = await open(figures({ files: { bytes: null, day: null, limit: 5 * GB, percent: null, status: null } }));
      expect(m.row('files').text()).toContain('Measured every night: the first figure comes tomorrow.');
      expect(m.row('files').find('[role="progressbar"]').exists()).toBe(false);
    });

    it('the assistant with 0: what the plan does not include, and no motive', async () => {
      const m = await open(figures(), { assistant: { ...MESSAGES, used: 0, limit: 0 } });
      expect(m.row('assistant').text()).toContain('Your plan does not include the assistant');
      expect(m.row('assistant').find('[role="progressbar"]').exists()).toBe(false);
      expect(m.part('verdict').attributes('data-tone')).toBe('success');
    });

    it('the assistant failing says so on its row, with no figure, and the screen goes on', async () => {
      const m = await open(figures(), { assistant: 'failed' });
      expect(m.row('assistant').text()).toContain('Not available right now');
      expect(m.row('assistant').text()).not.toMatch(/\d/);
      expect(m.row('files').exists()).toBe(true);
    });

    it('while the assistant answers its row says it is reading', async () => {
      const m = await open(figures(), { assistant: 'waiting' });
      expect(m.row('assistant').text()).toContain('Reading…');
      expect(m.row('files').exists()).toBe(true);
    });

    it('asks the assistant apart, and only once the plan is known', async () => {
      const m = await open();
      expect(m.asked).toEqual([]);
      await m.result(m.call, OP, figures());
      await flush();
      expect(m.asked).toEqual(['/api/assistant/usage']);
      await m.result(m.call, OP, figures({ people: { used: 4, limit: 5 } }));
      await flush();
      expect(m.asked).toEqual(['/api/assistant/usage']);
    });

    it('an app whose plan includes none, one that failed and one not measured yet', async () => {
      const none = await open(figures({ meters: [{ ...WHATSAPP, used: 0, limit: 0 }] }));
      expect(none.row('whatsapp_inbox').text()).toContain('Your plan does not include WhatsApp');
      none.wrapper.unmount();
      const failed = await open(figures({ meters: [{ ...WHATSAPP, used: null, limit: null, available: false }] }));
      expect(failed.row('whatsapp_inbox').text()).toContain('Not available right now');
      failed.wrapper.unmount();
      const waiting = await open(figures({ meters: [{ ...WHATSAPP, used: null, limit: null }] }));
      expect(waiting.row('whatsapp_inbox').text()).toContain('Not measured yet.');
    });
  });

  describe('capacity', () => {
    it('is called so, with its connections under it; nothing more when it never fell short', async () => {
      const m = await open(figures());
      expect(m.row('capacity').text()).toContain('Capacity');
      expect(m.row('capacity').text()).toContain('2 of 3 connections');
      expect(m.row('capacity').text()).not.toContain('Fell short');
      expect(m.row('capacity').get('.usage-meter').attributes('data-tone')).toBe('success');
    });

    it('says how many times it fell short this week', async () => {
      const many = await open(figures({ connections: FELL_SHORT }));
      expect(many.row('capacity').text()).toContain('Fell short 4 times this week');
      expect(many.row('capacity').get('.usage-meter').attributes('data-tone')).toBe('danger');
      many.wrapper.unmount();
      const once = await open(figures({ connections: { ...FELL_SHORT, busy_last_7_days: 1 } }));
      expect(once.row('capacity').text()).toContain('Fell short once this week');
    });

    it('counted for less than 7 days says since when', async () => {
      const m = await open(figures({ connections: { ...FELL_SHORT, busy_since: '2026-10-28' } }));
      expect(m.row('capacity').text()).toContain('Since Oct 28, 2026');
    });

    it('a Free plan’s first operation is no alarm', async () => {
      const m = await open(figures({ connections: { ...FIGURES.connections, peak_today: 1, limit: 1 } }));
      expect(m.row('capacity').get('.usage-meter').attributes('data-tone')).toBe('success');
      expect(m.part('verdict').attributes('data-tone')).toBe('success');
    });

    it('a plan with all the service gives never offers to upgrade it: it says where to tell us', async () => {
      embed({ name: 'Bar', plan_url: PLAN_URL });
      const m = await open(figures({ plan_slug: 'pro', connections: TOP_PLAN }));
      // No green over «Fell short», and no red: a bigger plan would give no more.
      expect(m.part('verdict').attributes('data-tone')).toBe('neutral');
      expect(m.part('verdict').text()).toContain(
        'You do not need to upgrade: you already have the maximum capacity, but it sometimes falls short.',
      );
      expect(m.part('verdict').text()).not.toContain('Your plan is enough');
      expect(m.part('verdict-retry').exists()).toBe(false);
      expect(m.row('capacity').text()).toContain('You already have the maximum capacity: tell us in “Report a problem”.');
      expect(m.row('capacity').text()).toContain('6 of 6 connections');
      expect(m.row('capacity').get('.usage-meter').attributes('data-tone')).toBe('success');
      expect(m.row('capacity').find('a').exists()).toBe(false);
    });

    it('at the top of the service, a real motive still wins the line', async () => {
      const m = await open(figures({ plan_slug: 'pro', connections: TOP_PLAN, files: NEAR_FILES }));
      expect(m.part('verdict').attributes('data-tone')).toBe('warning');
      expect(m.part('verdict').text()).toContain('You should upgrade: you are almost out of space for files');
    });

    it('at the top of the service, never having fallen short, the line is green', async () => {
      const m = await open(figures({ plan_slug: 'pro', connections: { ...TOP_PLAN, busy_last_7_days: 0 } }));
      expect(m.part('verdict').attributes('data-tone')).toBe('success');
      expect(m.part('verdict').text()).toContain('Your plan is enough');
    });

    it('with no measure today says so: no bar, never a zero', async () => {
      const m = await open(figures({ connections: { ...FIGURES.connections, peak_today: null } }));
      expect(m.row('capacity').text()).toContain('Not measured today yet.');
      expect(m.row('capacity').find('[role="progressbar"]').exists()).toBe(false);
    });
  });

  describe('for your information', () => {
    it('what no plan limits, with no bar or pill', async () => {
      const m = await open(figures());
      expect(m.part('information-heading').text()).toBe('For your information');
      const info = m.part('information');
      expect(info.find('[role="progressbar"]').exists()).toBe(false);
      expect(m.part('info-requests').text()).toContain('Requests this month');
      expect(m.part('info-requests').text()).toContain('18,420');
      expect(m.part('info-active').text()).toContain('Active now');
      expect(m.part('info-active').text()).toContain('2');
      expect(m.part('info-month').text()).toContain('Last 30 days');
      expect(m.part('info-month').text()).toContain('6');
      expect(m.part('info-month').text()).toContain('Measured on Oct 30, 2026');
      expect(m.part('info-database').text()).toContain('Database size');
      expect(m.part('info-database').text()).toContain('312 MB');
      expect(m.part('info-database').text()).toContain('Measured on Oct 30, 2026');
    });

    it('requests counted since after day 1 say since when; a true zero is a zero', async () => {
      const m = await open(figures({ requests: { this_month: 0, since: '2026-10-09' } }));
      expect(m.part('info-requests').text()).toContain('0');
      expect(m.part('info-requests').text()).toContain('Since Oct 9, 2026');
    });

    it('what was not measured yet says so, never with a zero', async () => {
      const m = await open(
        figures({
          requests: { this_month: null, since: null },
          activity: { active_now: 0, last_30_days: null, day: null },
          database: { bytes: null, day: null },
        }),
      );
      expect(m.part('info-requests').text()).toContain('Not measured today yet.');
      expect(m.part('info-month').text()).toContain('Measured every night: the first figure comes tomorrow.');
      expect(m.part('info-database').text()).toContain('Measured every night: the first figure comes tomorrow.');
      expect(m.part('info-active').text()).toContain('0');
    });
  });
});
