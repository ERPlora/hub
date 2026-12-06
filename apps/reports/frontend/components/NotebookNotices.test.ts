import { describe, expect, it } from 'vitest';

import { mountReports } from '../__tests__/mount-reports';
import NotebookNotices from './NotebookNotices.vue';

describe('NotebookNotices', () => {
  it('offers suggestions without a block when no data can answer', async () => {
    const m = await mountReports(NotebookNotices, {
      props: { cannot: 'Weather tomorrow', missed: '', suggestions: ['Sales this month'], error: '', planUrl: '' },
    });
    expect(m.wrapper.text()).toContain('Weather tomorrow');
    expect(m.wrapper.text()).toContain('cannot be answered');
    await m.wrapper.get('[data-testid="notebook-notice-suggestion-0"]').trigger('click');
    expect(m.wrapper.emitted('ask')).toEqual([['Sales this month']]);
    expect(m.wrapper.find('[data-testid="notebook-turn-retry"]').exists()).toBe(false);
  });

  it('says plainly that a request got no block, with the suggestions and Retry', async () => {
    const m = await mountReports(NotebookNotices, {
      props: { cannot: '', missed: 'How much did I sell?', suggestions: ['Sales this month'], error: '', planUrl: '' },
    });
    const notice = m.wrapper.get('[data-testid="notebook-no-block"]');
    expect(notice.text()).toContain('How much did I sell?');
    expect(notice.text()).toContain('did not give a block');
    expect(notice.text()).not.toContain('assistant');
    await m.wrapper.get('[data-testid="notebook-notice-suggestion-0"]').trigger('click');
    await m.wrapper.get('[data-testid="notebook-turn-retry"]').trigger('click');
    expect([m.wrapper.emitted('ask'), m.wrapper.emitted('retry')]).toEqual([[['Sales this month']], [[]]]);
    expect(m.wrapper.find('[data-testid="notebook-turn-error"]').exists()).toBe(false);
  });

  it('offers plans when the monthly messages are spent', async () => {
    const m = await mountReports(NotebookNotices, {
      props: { cannot: '', missed: '', suggestions: [], error: 'assistant.quota_exceeded', planUrl: 'https://erplora.example/plans' },
    });
    expect(m.wrapper.text()).toContain("used the assistant's messages");
    expect(m.wrapper.get('[data-testid="notebook-see-plans"]').attributes('href')).toBe('https://erplora.example/plans');
  });

  it('offers Retry for a failed assistant turn', async () => {
    const m = await mountReports(NotebookNotices, {
      props: { cannot: '', missed: '', suggestions: [], error: 'assistant.unreachable', planUrl: '' },
    });
    await m.wrapper.get('[data-testid="notebook-turn-retry"]').trigger('click');
    expect(m.wrapper.emitted('retry')).toEqual([[]]);
  });
});
