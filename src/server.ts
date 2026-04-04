import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Logger } from "pino";
import * as gems from "./domains/gems/index";
import * as vision from "./domains/vision/index";

export function createServer(logger: Logger): McpServer {
  const log = logger.child({ name: "scry.server" });
  const server = new McpServer({ name: "scry", version: "1.0.0" });
  gems.register(server, log);
  vision.register(server, log);
  log.info("MCP server created");
  return server;
}
