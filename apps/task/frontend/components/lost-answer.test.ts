// The answer of a write lost on its way (TASK-F01, F09, F10, F13): the server did it, the connection was cut and pressing
// again did it twice. The screen says that it could not be confirmed and keeps what was typed, and pressing again is the
// same attempt, which the server answers with what it had made. Opened again, it is another one.
import { toastError } from '@erplora/ui/shell';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { click, ionValue, mountTask, settle } from '../__tests__/mount-task';
import { project } from '../__tests__/project';
import { task } from '../__tests__/task';
import ProjectSheet from './ProjectSheet.vue';
import TaskFormModal from './TaskFormModal.vue';
import TaskSheet from './TaskSheet.vue';

type Locale = 'en' | 'es';

interface Place {
  component: Component;
  props: Record<string, unknown>;
  /** What the screen follows and must have before anything can be typed. */
  follows?: [op: 'task.task.detail' | 'task.project.detail', answer: unknown];
  path: string;
  box: string;
  submit: string;
  key: RegExp;
  /** Where the reason is painted; a toast when there is none. */
  error?: string;
  said: Record<Locale, string>;
}

const TASK_SAID = {
  en: 'We couldn’t confirm whether the task was created. Creating it again won’t duplicate it.',
  es: 'No hemos podido confirmar si la tarea se creó. Si vuelves a crearla no se duplicará.',
};
const SHEET = { component: TaskSheet, props: { taskId: 't1' }, follows: ['task.task.detail', task()], error: 'task-sheet-error' } satisfies Partial<Place>;

const PLACES: Record<string, Place> = {
  'Create task': {
    component: TaskFormModal,
    props: { task: null },
    path: '/api/task/tasks',
    box: 'task-form-title',
    submit: 'task-form-submit',
    key: /^task-[0-9a-f-]{36}$/,
    error: 'task-form-error',
    said: TASK_SAID,
  },
  'Add subtask': {
    ...SHEET,
    path: '/api/task/tasks',
    box: 'task-sheet-new-subtask',
    submit: 'task-sheet-add-subtask',
    key: /^subtask-[0-9a-f-]{36}$/,
    said: {
      en: 'We couldn’t confirm whether the subtask was added. Adding it again won’t duplicate it.',
      es: 'No hemos podido confirmar si la subtarea se añadió. Si vuelves a añadirla no se duplicará.',
    },
  },
  Comment: {
    ...SHEET,
    path: '/api/task/comments',
    box: 'task-sheet-new-comment',
    submit: 'task-sheet-add-comment',
    key: /^comment-[0-9a-f-]{36}$/,
    said: {
      en: 'We couldn’t confirm whether the comment was added. Commenting again won’t duplicate it.',
      es: 'No hemos podido confirmar si el comentario se añadió. Si vuelves a comentar no se duplicará.',
    },
  },
  'Add task': {
    component: ProjectSheet,
    props: { projectId: 'p1' },
    follows: ['task.project.detail', project()],
    path: '/api/task/tasks',
    box: 'task-project-sheet-new-task',
    submit: 'task-project-sheet-add-task',
    key: /^task-[0-9a-f-]{36}$/,
    said: TASK_SAID,
  },
};

describe.each(Object.entries(PLACES))('«%s» whose answer is lost on its way', (_name, place) => {
  async function setup(locale: Locale = 'en') {
    const m = await mountTask(place.component, { props: { ...place.props, open: true }, locale });
    await m.wrapper.setProps({ 'onUpdate:open': (open: boolean) => m.wrapper.setProps({ open }) });
    await settle();
    if (place.follows) {
      await m.live();
      await m.result(...place.follows);
    }
    const send = async () => {
      await ionValue(m.inDoc(place.box), 'Restock', 'ionInput');
      await click(m.inDoc(place.submit));
    };
    const keys = () => m.sent().filter((c) => c.path === place.path).map((c) => (c.body as { attempt_key: string }).attempt_key);
    m.answerBy({ [place.path]: () => Promise.reject(new TypeError('Failed to fetch')) });
    vi.mocked(toastError).mockClear();
    await send();
    const said = () => (place.error ? m.inDoc(place.error)?.textContent?.trim() : vi.mocked(toastError).mock.calls.at(-1)?.[0]);
    return { ...m, send, keys, said, typed: () => (m.inDoc(place.box) as HTMLInputElement | null)?.value };
  }

  it.each(['en', 'es'] as const)('says that it could not be confirmed and keeps what was typed (%s)', async (locale) => {
    const s = await setup(locale);
    expect(s.said()).toBe(place.said[locale]);
    expect(s.typed()).toBe('Restock');
  });

  it('is the same attempt when pressed again, and the one after it is another', async () => {
    const s = await setup();
    s.answer(201, task());
    await click(s.inDoc(place.submit));
    const [lost, again] = s.keys();
    expect(lost).toMatch(place.key);
    expect(again).toBe(lost);
    await s.wrapper.setProps({ open: true });
    await settle();
    await s.send();
    expect(s.keys()[2]).toMatch(place.key);
    expect(s.keys()[2]).not.toBe(lost);
  });

  it('opened again, says nothing and is another attempt', async () => {
    const s = await setup();
    await s.wrapper.setProps({ open: false });
    await s.wrapper.setProps({ open: true });
    await settle();
    if (place.error) expect(s.said()).toBeUndefined();
    await s.send();
    const [lost, reopened] = s.keys();
    expect(reopened).toMatch(place.key);
    expect(reopened).not.toBe(lost);
  });
});

it('«Add task» in the project opened next in the same sheet is another attempt', async () => {
  const m = await mountTask(ProjectSheet, { props: { open: true, projectId: 'p1' } });
  await m.live();
  const add = async (id: string) => {
    await m.result('task.project.detail', project({ id }), { id });
    await ionValue(m.inDoc('task-project-sheet-new-task'), 'Restock', 'ionInput');
    await click(m.inDoc('task-project-sheet-add-task'));
  };
  m.answerBy({ '/api/task/tasks': () => Promise.reject(new TypeError('Failed to fetch')) });
  await add('p1');
  await m.wrapper.setProps({ projectId: 'p2' });
  await settle();
  await add('p2');
  const [first, next] = m.sent().map((c) => c.body as { project_id: string; attempt_key: string });
  expect([first.project_id, next.project_id]).toEqual(['p1', 'p2']);
  expect(next.attempt_key).not.toBe(first.attempt_key);
});
