import { describe, expect, it } from 'vitest';

import { answerTo } from './assistant-provider';

const question = { role: 'user', content: 'Hazme un resumen de las ventas y las reservas de hoy, con la caja.' };
const asked = (...ids: string[]) => ({
  role: 'assistant',
  content: '',
  tool_calls: ids.map((id) => ({ id, type: 'function', function: { name: 'sale__sale__today' } })),
});
const result = (id: string) => ({ role: 'tool', tool_call_id: id, content: '{"total": 120}' });

describe('the e2e provider refuses what every real one refuses', () => {
  it('a call of the model without its result in the conversation is a 400', () => {
    expect(answerTo([question, asked('toolu_1', 'toolu_2'), result('toolu_1'), question]).status).toBe(400);
  });

  it('a conversation where every call has its result is answered', () => {
    expect(answerTo([question, asked('toolu_1'), result('toolu_1')]).status).toBe(200);
  });
});
