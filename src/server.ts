import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as gems from "./domains/gems/index";

export function createServer(): McpServer {
  const server = new McpServer({ name: "scry", version: "1.0.0" });
  gems.register(server);
  return server;
}
