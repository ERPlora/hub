// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { describedFlows, flowsOf } from './workbook-flows';

describe('the flows the WORKBOOKs describe', () => {
  it('are the ids of the headings, not the ones a text only mentions', () => {
    expect(flowsOf('### CHAT-F08 Contestar desde el Hub\n\nVéase CHAT-F99.\n\n### ONLINE_ORDER-F01 Generar')).toEqual(['CHAT-F08', 'ONLINE_ORDER-F01']);
  });

  it('come from the apps and from the platform', () => {
    expect(describedFlows().has('CHAT-F08')).toBe(true);
    expect(describedFlows().has('BASE-F18')).toBe(true);
    expect(describedFlows().has('CHAT-F999')).toBe(false);
  });
});
