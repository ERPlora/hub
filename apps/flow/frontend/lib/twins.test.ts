// A record an action takes two ways, by its id or by its words, is offered and filled once (WORKBOOK FLOW-F11).
import { describe, expect, it } from 'vitest';

import type { FieldOut } from '../../../../frontend/generated/operation-types/flow';
import { entryName, offeredFields, paramsWith, unsetFields } from './twins';
import { fieldOf } from '../__tests__/catalog';

const field = (name: string, { required = false, type = 'string', by_id = null as string | null } = {}): FieldOut => fieldOf({ name, type, required, by_id });

// The catalog names, beside the words of a record, the datum that takes it by its id (`by_id`).
const CREATE_TASK: FieldOut[] = [
  field('title', { required: true }),
  field('priority', { type: 'choice' }),
  field('project_id', { type: 'uuid' }),
  field('project', { by_id: 'project_id' }),
  field('parent_id', { type: 'uuid' }),
  field('parent', { by_id: 'parent_id' }),
  field('assigned_to_id', { type: 'uuid' }),
  field('assignee', { by_id: 'assigned_to_id' }),
  field('description'),
];

const COMPLETE_TASK: FieldOut[] = [field('id', { type: 'uuid' }), field('task', { by_id: 'id' })];

const names = (fields: readonly FieldOut[]): string[] => fields.map((one) => one.name);

describe('«Add information»', () => {
  it('never offers a datum the action requires: it has its own field', () => {
    expect(names(offeredFields(CREATE_TASK, {}))).not.toContain('title');
  });

  it('offers a record the action takes by its id or by its words once, by its words (hub#2729)', () => {
    expect(names(offeredFields(CREATE_TASK, { title: 'Hi' }))).toEqual(['priority', 'project', 'parent', 'assignee', 'description']);
  });

  it('offers once a record whose words are not named after its id: the task by «id» or «task», the person by «assigned_to_id» or «assignee» (hub#2884)', () => {
    expect(names(offeredFields(COMPLETE_TASK, {}))).toEqual(['task']);
    expect(names(offeredFields(CREATE_TASK, { title: 'Hi' }))).not.toContain('assigned_to_id');
  });

  it('no longer offers a record that already has a value, whichever of the two holds it', () => {
    expect(names(offeredFields(CREATE_TASK, { title: 'Hi', project_id: 'input.project_id', parent: 'Opening', assigned_to_id: 'input.member_id' }))).toEqual(['priority', 'description']);
    expect(names(offeredFields(COMPLETE_TASK, { id: 'steps.s1.id' }))).toEqual([]);
  });

  it('offers a list of records once too: the services by their names or by their ids', () => {
    const slots = [field('service_ids', { type: 'array' }), field('services', { type: 'array', by_id: 'service_ids' }), field('starts_at', { type: 'date-time' })];
    expect(names(offeredFields(slots, {}))).toEqual(['services', 'starts_at']);
  });

  it('keeps apart what the catalog does not pair, however alike their names', () => {
    const apart = [field('table'), field('table_id', { type: 'uuid' }), field('note')];
    expect(names(offeredFields(apart, {}))).toEqual(['table', 'table_id', 'note']);
    expect(paramsWith(apart, { table: '' }, { name: 'table', value: 'input.table_id' })).toEqual({ table: 'input.table_id' });
  });
});

describe('what cannot be typed', () => {
  it('is not offered: a list of rows with several data, or one with data inside; a list of values is (hub#4475)', () => {
    const quote = [
      fieldOf({ name: 'lines', type: 'array', item: { type: 'object', choices: [] } }),
      fieldOf({ name: 'services', type: 'array', item: { type: 'object', choices: [], words: 'service', by_id: 'service_id' } }),
      fieldOf({ name: 'tags', type: 'array', item: { type: 'string', choices: [] } }),
      field('repeat', { type: 'object' }),
    ];
    expect(names(offeredFields(quote, {}))).toEqual(['services', 'tags']);
    expect(names(unsetFields(quote, {}))).toEqual(['services', 'tags']);
  });
});

describe('«Fix a datum»', () => {
  it('offers every datum without a value, the required ones too, a record taken two ways once, by its words (hub#4355)', () => {
    expect(names(unsetFields(CREATE_TASK, {}))).toEqual(['title', 'priority', 'project', 'parent', 'assignee', 'description']);
    expect(names(unsetFields(CREATE_TASK, { title: 'Hi', project_id: 'input.project_id', assignee: 'Ana' }))).toEqual(['priority', 'parent', 'description']);
    expect(names(unsetFields(COMPLETE_TASK, {}))).toEqual(['task']);
  });
});

describe('the value of a record said two ways', () => {
  const params = { title: 'Hi', project: '' };

  it('keeps what is typed as the record said by its words', () => {
    expect(paramsWith(CREATE_TASK, params, { name: 'project', value: 'Marketing' })).toEqual({ title: 'Hi', project: 'Marketing' });
    expect(paramsWith(CREATE_TASK, params, { name: 'project', value: 'Room {{input.number}}' })).toEqual({ title: 'Hi', project: 'Room {{input.number}}' });
  });

  it('keeps one datum of the automation that is an id, inserted alone, as the record by its id', () => {
    expect(paramsWith(CREATE_TASK, params, { name: 'project', value: 'input.project_id' })).toEqual({ title: 'Hi', project_id: 'input.project_id' });
    expect(paramsWith(CREATE_TASK, params, { name: 'project', value: 'steps.s1.id' })).toEqual({ title: 'Hi', project_id: 'steps.s1.id' });
    expect(paramsWith(CREATE_TASK, params, { name: 'project', value: 'steps.s1.item.project_id' })).toEqual({ title: 'Hi', project_id: 'steps.s1.item.project_id' });
    expect(paramsWith(COMPLETE_TASK, { task: '' }, { name: 'task', value: 'steps.s1.id' })).toEqual({ id: 'steps.s1.id' });
    expect(paramsWith(CREATE_TASK, { title: 'Hi', assignee: '' }, { name: 'assignee', value: 'input.member_id' })).toEqual({ title: 'Hi', assigned_to_id: 'input.member_id' });
  });

  it('keeps a datum inserted alone that is not an id as the record by its words', () => {
    expect(paramsWith(CREATE_TASK, params, { name: 'project', value: 'steps.s1.name' })).toEqual({ title: 'Hi', project: 'steps.s1.name' });
    expect(paramsWith(CREATE_TASK, params, { name: 'project', value: 'input.paid' })).toEqual({ title: 'Hi', project: 'input.paid' });
    expect(paramsWith(COMPLETE_TASK, { task: '' }, { name: 'task', value: 'Call the bank' })).toEqual({ task: 'Call the bank' });
    expect(paramsWith(CREATE_TASK, params, { name: 'project', value: 'vip_id' })).toEqual({ title: 'Hi', project: 'vip_id' });
  });

  it('goes back to its words when the id is taken out, and never keeps the two', () => {
    const byId = { title: 'Hi', project_id: 'input.project_id' };
    expect(paramsWith(CREATE_TASK, byId, { name: 'project_id', value: '' })).toEqual({ title: 'Hi', project: '' });
    expect(paramsWith(CREATE_TASK, { ...byId, project: 'Marketing' }, { name: 'project', value: 'Sales' })).toEqual({ title: 'Hi', project: 'Sales' });
    expect(paramsWith(COMPLETE_TASK, { id: 'steps.s1.id' }, { name: 'id', value: '' })).toEqual({ task: '' });
  });

  it('keeps a list of ids inserted alone as the records by their ids', () => {
    const slots = [field('service_ids', { type: 'array' }), field('services', { type: 'array', by_id: 'service_ids' })];
    expect(paramsWith(slots, { services: '' }, { name: 'services', value: 'steps.s1.service_ids' })).toEqual({ service_ids: 'steps.s1.service_ids' });
    expect(paramsWith(slots, { services: [] }, { name: 'services', value: ['input.service_id'] })).toEqual({ service_ids: ['input.service_id'] });
    expect(paramsWith(slots, { services: [] }, { name: 'services', value: ['input.service_id', 'Cut'] })).toEqual({ services: ['input.service_id', 'Cut'] });
  });

  it('sets any other datum as it is', () => {
    expect(paramsWith(CREATE_TASK, params, { name: 'priority', value: 'high' })).toEqual({ title: 'Hi', project: '', priority: 'high' });
    expect(paramsWith(CREATE_TASK, params, { name: 'unknown_id', value: 'input.id' })).toEqual({ title: 'Hi', project: '', unknown_id: 'input.id' });
  });
});

describe('the name a datum is painted by', () => {
  it('is that of its words for a record kept by its id: the task by its id is still «Task» (hub#2884)', () => {
    expect(entryName(COMPLETE_TASK, 'id')).toBe('task');
    expect(entryName(CREATE_TASK, 'assigned_to_id')).toBe('assignee');
    expect(entryName(CREATE_TASK, 'project_id')).toBe('project');
  });

  it('is its own for any other datum', () => {
    expect(entryName(CREATE_TASK, 'task')).toBe('task');
    expect(entryName(CREATE_TASK, 'priority')).toBe('priority');
    expect(entryName(COMPLETE_TASK, 'unknown')).toBe('unknown');
  });
});
