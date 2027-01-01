/** Where the AI programs of a business connect to it (MCP), with one of its API keys. */
export function mcpAddress(): string {
  return `${window.location.origin}/api/mcp`;
}
