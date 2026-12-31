// @vitest-environment node
// Which of the two modes of the assistant a scenario run measures: the server's (its tools run in the Hub) or the
// browser's (its tools run in the page, with the API), and which turn route each one streams.
import { describe, expect, it } from 'vitest';

import { assistantMode, turnMode } from './assistant-mode';

describe('assistantMode', () => {
  it("is the browser's, the Hub's only chat, unless QA_ASSISTANT_MODE names the server's", () => {
    expect(assistantMode({})).toBe('browser');
    expect(assistantMode({ QA_ASSISTANT_MODE: '' })).toBe('browser');
    expect(assistantMode({ QA_ASSISTANT_MODE: ' browser ' })).toBe('browser');
    expect(assistantMode({ QA_ASSISTANT_MODE: 'server' })).toBe('server');
  });

  it('stops a run that names no mode it knows, saying which there are', () => {
    expect(() => assistantMode({ QA_ASSISTANT_MODE: 'api' })).toThrow(/QA_ASSISTANT_MODE.*server.*browser/);
  });
});

describe('turnMode', () => {
  it('tells the turn of each mode by its route, and nothing else', () => {
    expect(turnMode('http://a.localhost:8030/api/assistant/turn')).toBe('server');
    expect(turnMode('http://a.localhost:8030/api/assistant/browser/turn')).toBe('browser');
    expect(turnMode('http://a.localhost:8030/api/assistant/relevance')).toBeNull();
    expect(turnMode('http://a.localhost:8030/api/inventory/products')).toBeNull();
  });
});
