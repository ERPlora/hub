import { describe, expect, it } from 'vitest';

import type { RuleOut } from '../../../../frontend/generated/operation-types/tip';
import {
  hoursText,
  lineError,
  newPoolLine,
  newTipOutLine,
  poolText,
  roleOptions,
  ruleDraft,
  ruleInput,
  tipOutTexts,
} from './split';

const t = (key: string, named: Record<string, unknown> = {}) => `${key}${JSON.stringify(named)}`;

const RULE: RuleOut = {
  id: 'r1',
  name: 'Floor pool',
  split_by: 'equal',
  roles: [
    { role_id: 'k', role_name: 'Kitchen', points: '0.50' },
    { role_id: 'w', role_name: 'Waiter', points: '1.00' },
  ],
  tip_outs: [{ from_role_id: 'w', from_role_name: 'Waiter', to_role_id: 'k', to_role_name: 'Kitchen', percent: '2.50', base: 'sales' }],
  created_at: '2026-11-25T09:00:00Z',
  updated_at: '2026-11-25T09:00:00Z',
};

describe('poolText', () => {
  it('names each role of the pool with its points, in the language of the page', () => {
    expect(poolText(RULE, 'en')).toBe('Kitchen 0.5 · Waiter 1');
    expect(poolText(RULE, 'es')).toBe('Kitchen 0,5 · Waiter 1');
  });

  it('is a dash without a pool', () => {
    expect(poolText({ ...RULE, roles: [] }, 'en')).toBe('—');
  });
});

describe('tipOutTexts', () => {
  it('says who gives what share of what to whom, a sentence per tip-out', () => {
    expect(tipOutTexts(RULE, t, 'en')).toEqual(['tip.split.rules.tipOut.sales{"from":"Waiter","to":"Kitchen","percent":"2.5%"}']);
    const ofTips = { ...RULE, tip_outs: [{ ...RULE.tip_outs[0], base: 'tips' as const, percent: '10.00' }] };
    expect(tipOutTexts(ofTips, t, 'es')).toEqual(['tip.split.rules.tipOut.tips{"from":"Waiter","to":"Kitchen","percent":"10 %"}']);
  });
});

describe('hoursText', () => {
  it('writes the clocked seconds as hours with at most one decimal', () => {
    expect(hoursText(27000, 'en')).toBe('7.5 hr');
    expect(hoursText(27000, 'es')).toBe('7,5 h');
    expect(hoursText(28800, 'en')).toBe('8 hr');
  });

  it('is a dash without a working day that day', () => {
    expect(hoursText(null, 'en')).toBe('—');
  });
});

describe('roleOptions', () => {
  it('offers the active roles by name and keeps those the rule already has, retired ones too', () => {
    const active = [
      { id: 'w', name: 'Waiter' },
      { id: 'b', name: 'Bar' },
    ];
    expect(roleOptions(active, RULE)).toEqual([
      { id: 'b', name: 'Bar' },
      { id: 'k', name: 'Kitchen' },
      { id: 'w', name: 'Waiter' },
    ]);
    const poolOnly = { ...RULE, roles: [{ role_id: 'd', role_name: 'Dishwasher', points: '1.00' }], tip_outs: [] };
    expect(roleOptions(active, poolOnly).map((role) => role.name)).toEqual(['Bar', 'Dishwasher', 'Waiter']);
    expect(roleOptions(active, null)).toEqual([
      { id: 'b', name: 'Bar' },
      { id: 'w', name: 'Waiter' },
    ]);
  });
});

describe('ruleDraft and ruleInput', () => {
  it('a new rule starts by clocked hours with one role of the pool at one point', () => {
    expect(ruleDraft(null, 'en')).toEqual({ name: '', splitBy: 'hours', roles: [newPoolLine()], tipOuts: [] });
    expect(newPoolLine()).toEqual({ roleId: '', points: '1' });
    expect(newTipOutLine()).toEqual({ fromRoleId: '', toRoleId: '', percent: '', base: 'sales' });
  });

  it('a rule to edit comes with its figures written as the page writes decimals', () => {
    expect(ruleDraft(RULE, 'es')).toEqual({
      name: 'Floor pool',
      splitBy: 'equal',
      roles: [
        { roleId: 'k', points: '0,5' },
        { roleId: 'w', points: '1' },
      ],
      tipOuts: [{ fromRoleId: 'w', toRoleId: 'k', percent: '2,5', base: 'sales' }],
    });
  });

  it('sends what was written, a decimal comma as a point and a role not chosen as none, for the server to judge', () => {
    const draft = {
      name: 'Bar pool',
      splitBy: 'hours' as const,
      roles: [
        { roleId: 'b', points: ' 0,75 ' },
        { roleId: '', points: '' },
      ],
      tipOuts: [{ fromRoleId: 'w', toRoleId: '', percent: '3,5', base: 'tips' as const }],
    };
    expect(ruleInput(draft)).toEqual({
      name: 'Bar pool',
      split_by: 'hours',
      roles: [
        { role_id: 'b', points: '0.75' },
        { role_id: null, points: '' },
      ],
      tip_outs: [{ from_role_id: 'w', to_role_id: null, percent: '3.5', base: 'tips' }],
    });
  });
});

describe('lineError', () => {
  const errors = { 'roles.0.points': 'Too many.', 'roles.1': 'Say the role.', 'tip_outs.0.to_role_id': 'Gone.' };

  it('is the reason of a field of a line, or of the whole line for its role', () => {
    expect(lineError(errors, 'roles.0', 'points')).toBe('Too many.');
    expect(lineError(errors, 'roles.1', 'role_id')).toBe('Say the role.');
    expect(lineError(errors, 'roles.1', 'points')).toBeUndefined();
    expect(lineError(errors, 'tip_outs.0', 'to_role_id')).toBe('Gone.');
    expect(lineError(errors, 'tip_outs.0', 'from_role_id')).toBeUndefined();
  });
});
