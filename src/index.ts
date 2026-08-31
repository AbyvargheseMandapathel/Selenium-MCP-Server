#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerTools } from './tools/index.js';

async function main() {
  const server = new McpServer({
    name: 'selenium-mcp-server',
    version: '1.0.0'
  });

  // Register all Selenium automation tools
  registerTools(server);

  // Setup stdio transport
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('[selenium-mcp-server] Selenium MCP Server is running over stdio');
}

main().catch((err) => {
  console.error('[selenium-mcp-server] Fatal error in main:', err);
  process.exit(1);
});
