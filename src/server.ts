import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import * as gems from "./domains/gems/index";
import * as search from "./domains/search/index";

const ALL_DOMAINS = ["gems", "search"] as const;
type Domain = typeof ALL_DOMAINS[number];

export interface ServerOpts {
  braveApiKey?: string;
  domains?: Domain[];
}

export function parseDomains(header: string | undefined): Domain[] | undefined {
  if (!header) return undefined;
  const requested = header.split(",").map((s) => s.trim().toLowerCase());
  return requested.filter((d): d is Domain => (ALL_DOMAINS as readonly string[]).includes(d));
}

export function createServer(opts: ServerOpts = {}): McpServer {
  const server = new McpServer({ name: "scry", version: "1.0.0" });
  const enabled = opts.domains ?? [...ALL_DOMAINS];

  if (enabled.includes("gems")) gems.register(server);
  if (enabled.includes("search")) search.register(server, { braveApiKey: opts.braveApiKey });

  return server;
}
