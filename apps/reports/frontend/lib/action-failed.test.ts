import { ApiError } from '@erplora/ui/sdk';
import { describe, expect, it } from 'vitest';

import { actionFailed } from './action-failed';

const t = (key: string, named?: Record<string, unknown>) => `${key}: ${named?.reason}`;

describe('actionFailed', () => {
  it('says why an action could not be done', () => {
    expect(actionFailed(t, new ApiError(404, 'not_found', 'This block is gone.'))).toBe('reports.actionFailed: This block is gone.');
    expect(actionFailed(t, 'no space')).toBe('reports.actionFailed: no space');
  });

  it('says only that it could not be confirmed when the answer was lost', () => {
    expect(actionFailed(t, new ApiError(0, 'answer_lost', 'We couldn’t confirm it.'))).toBe('We couldn’t confirm it.');
  });
});
