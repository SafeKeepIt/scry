#!/usr/bin/env node

import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server";
import { logger } from "./logger";

async function main(): Promise<void> {
  const server = createServer(logger);
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info("Scry MCP server running on stdio");
}

main().catch((err) => {
  logger.fatal({ err }, "Fatal error");
  process.exit(1);
});
