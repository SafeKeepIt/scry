import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as gems from "./domains/gems/index";
import * as vision from "./domains/vision/index";

export function createServer(): McpServer {
  const server = new McpServer({ name: "scry", version: "1.0.0" });
  gems.register(server);
  vision.register(server);
  return server;
}
