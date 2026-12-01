// A record an action takes two ways, by its id or by its words, is offered and filled once (WORKBOOK FLOW-F11).
import { describe, expect, it } from 'vitest';

import type { FieldOut } from '../operations/catalog';
import { offeredFields, paramsWith } from './twins';

const field = (name: string, required = false, type = 'string'): FieldOut => ({ name, type, required, description: '', choices: [] });

const CREATE_TASK: FieldOut[] = [
  field('title', true),
  field('priority', false, 'choice'),
  field('project_id', false, 'uuid'),
  field('project'),
  field('parent_id', false, 'uuid'),
  field('parent'),
  field('description'),
];

const names = (fields: readonly FieldOut[]): string[] => fields.map((one) => one.name);

describe('«Add information»', () => {
  it('offers a record the action takes by its id or by its words once, by its words (hub#2729)', () => {
    expect(names(offeredFields(CREATE_TASK, { title: 'Hi' }))).toEqual(['priority', 'project', 'parent', 'description']);
  });

  it('no longer offers a record that already has a value, whichever of the two holds it', () => {
    expect(names(offeredFields(CREATE_TASK, { title: 'Hi', project_id: 'input.project_id', parent: 'Opening' }))).toEqual(['priority', 'description']);
  });

  it('offers a list of records once too: the services by their names or by their ids', () => {
    const slots = [field('service_ids', false, 'array'), field('services', false, 'array'), field('starts_at', false, 'date-time')];
    expect(names(offeredFields(slots, {}))).toEqual(['services', 'starts_at']);
  });

  it('keeps apart two data that only look alike: one the action requires is no alternative to the other', () => {
    const both = [field('event_id', true, 'uuid'), field('event', true), field('note')];
    expect(names(offeredFields(both, { event_id: '', event: '' }))).toEqual(['note']);
    expect(paramsWith(both, { event_id: '', event: 'Gala' }, { name: 'event_id', value: 'input.event_id' })).toEqual({ event_id: 'input.event_id', event: 'Gala' });
    const tableRequired = [field('table', true), field('table_id', false, 'uuid')];
    expect(paramsWith(tableRequired, { table: '' }, { name: 'table', value: 'input.table_id' })).toEqual({ table: 'input.table_id' });
    const idRequired = [field('table'), field('table_id', true, 'uuid')];
    expect(paramsWith(idRequired, { table_id: '' }, { name: 'table_id', value: 'Terrace' })).toEqual({ table_id: 'Terrace' });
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
  });

  it('keeps a datum inserted alone that is not an id as the record by its words', () => {
    expect(paramsWith(CREATE_TASK, params, { name: 'project', value: 'steps.s1.name' })).toEqual({ title: 'Hi', project: 'steps.s1.name' });
    expect(paramsWith(CREATE_TASK, params, { name: 'project', value: 'input.paid' })).toEqual({ title: 'Hi', project: 'input.paid' });
  });

  it('goes back to its words when the id is taken out, and never keeps the two', () => {
    const byId = { title: 'Hi', project_id: 'input.project_id' };
    expect(paramsWith(CREATE_TASK, byId, { name: 'project_id', value: '' })).toEqual({ title: 'Hi', project: '' });
    expect(paramsWith(CREATE_TASK, { ...byId, project: 'Marketing' }, { name: 'project', value: 'Sales' })).toEqual({ title: 'Hi', project: 'Sales' });
  });

  it('keeps a list of ids inserted alone as the records by their ids', () => {
    const slots = [field('service_ids', false, 'array'), field('services', false, 'array')];
    expect(paramsWith(slots, { services: '' }, { name: 'services', value: 'steps.s1.service_ids' })).toEqual({ service_ids: 'steps.s1.service_ids' });
  });

  it('sets any other datum as it is', () => {
    expect(paramsWith(CREATE_TASK, params, { name: 'priority', value: 'high' })).toEqual({ title: 'Hi', project: '', priority: 'high' });
    expect(paramsWith(CREATE_TASK, params, { name: 'unknown_id', value: 'input.id' })).toEqual({ title: 'Hi', project: '', unknown_id: 'input.id' });
  });
});
