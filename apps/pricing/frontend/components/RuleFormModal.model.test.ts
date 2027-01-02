// The discount rule's window keeps a layout of its own (the value of each type, the target of each scope, the business's
// money) and reads what the server judges each datum by from the model of the operation it sends (`base.operation.form`):
// the longest texts, what «Save» marks, the types and scopes it offers with their words, and what a new rule starts with.
// Each test changes the server's model and sees the window follow it.
import { afterEach, describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { formsOfTheScreens, withFields } from '../../../../frontend/__tests__/operation-forms';
import { rule } from '../__tests__/fixtures';
import { ionValue } from '../__tests__/mount-pricing';
import { named, setupAnswered } from '../__tests__/rule-form';

afterEach(() => formsOfTheScreens());

type Answered = Awaited<ReturnType<typeof setupAnswered>>;

const offered = (s: Answered, name: string): (string | undefined)[] =>
  [...s.field(name).querySelectorAll('ion-select-option')].map((option) => option.textContent?.trim());

describe('RuleFormModal: the rules of the model of the operation it sends', () => {
  it('limits and requires what the model of a new rule says, and starts as it does', async () => {
    formsOfTheScreens({
      'pricing.rule.create': withFields({
        code: { max_length: 20 },
        name: { max_length: 80 },
        applies_to: { default: 'products' },
        priority: { default: 7 },
        min_quantity: { required: true },
      }),
    });
    const s = await setupAnswered();
    expect([s.field('code').maxlength, s.field('name').maxlength]).toEqual([20, 80]);
    expect([s.field('applies_to').value, s.field('priority').value]).toEqual(['products', '7']);
    await named(s);
    await ionValue(s.field('percent'), '10', 'ionInput');
    expect(await markedOnPress(s.save())).toEqual(['min_quantity']);
  });

  it('offers the types the model names, in its order and with its words, and starts with the first', async () => {
    formsOfTheScreens({
      'pricing.rule.create': withFields({
        rule_type: {
          options: [
            { value: 'fixed', label: 'Off each unit' },
            { value: 'percent', label: 'Off the line' },
          ],
        },
      }),
    });
    const s = await setupAnswered();
    expect(offered(s, 'rule_type')).toEqual(['Off each unit', 'Off the line']);
    expect(s.field('rule_type').value).toBe('fixed');
    expect(s.field('amount')).toBeTruthy();
  });

  it('offers what a rule applies to as the model names it', async () => {
    formsOfTheScreens({
      'pricing.rule.create': withFields({
        applies_to: {
          options: [
            { value: 'all', label: 'All of it' },
            { value: 'product', label: 'One product' },
          ],
        },
      }),
    });
    const s = await setupAnswered();
    expect(offered(s, 'applies_to')).toEqual(['All of it', 'One product']);
  });

  it('an edit limits what the model of the edit says, and an emptied code is marked', async () => {
    formsOfTheScreens({ 'pricing.rule.update': withFields({ name: { max_length: 90 } }) });
    const s = await setupAnswered({ rule: rule() });
    expect([s.field('code').maxlength, s.field('name').maxlength]).toEqual([50, 90]);
    await ionValue(s.field('code'), '', 'ionInput');
    expect(await markedOnPress(s.save())).toEqual(['code']);
  });
});
