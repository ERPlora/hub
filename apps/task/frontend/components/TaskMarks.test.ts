// The head of a task's sheet: its status, its priority and, when it has any, the tags typed for it, one per label.
import { StatusPill } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { mountTask } from '../__tests__/mount-task';
import { task } from '../__tests__/task';
import TaskMarks from './TaskMarks.vue';

async function setup(over: Parameters<typeof task>[0], locale: 'en' | 'es' = 'en') {
  const m = await mountTask(TaskMarks, { props: { task: task(over) }, locale });
  const pills = () => m.wrapper.findAllComponents(StatusPill).map((pill) => [pill.props('label'), pill.props('tone'), pill.props('dot')]);
  const tags = () => m.wrapper.find('[data-testid="task-sheet-tags"]');
  return { ...m, pills, tags };
}

describe('TaskMarks', () => {
  it('paints the status, the priority and every tag, in the order they were typed', async () => {
    const s = await setup({ status: 'in_progress', priority: 'urgent', tags: ['informe', 'cliente'] });
    expect(s.pills()).toEqual([
      ['In Progress', 'info', true],
      ['Urgent', 'danger', false],
    ]);
    expect(s.tags().attributes('aria-label')).toBe('Tags');
    expect(s.tags().findAll('li').map((tag) => tag.text())).toEqual(['informe', 'cliente']);
  });

  it('names the list of tags in the language of the hub', async () => {
    const s = await setup({ tags: ['contrato'] }, 'es');
    expect(s.tags().attributes('aria-label')).toBe('Etiquetas');
  });

  it('leaves the tags out when the task has none', async () => {
    const s = await setup({ tags: [] });
    expect(s.pills()).toHaveLength(2);
    expect(s.tags().exists()).toBe(false);
  });
});
