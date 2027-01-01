import { expect, it } from 'vitest';

import { mcpAddress } from './mcp-address';

it('is the door of the business the page is open on', () => {
  expect(mcpAddress()).toBe(`${window.location.origin}/api/mcp`);
});
