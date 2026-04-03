#!/usr/bin/env node

import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { createServer } from "./server";

const PORT = parseInt(process.env.PORT ?? "3333", 10);

const app = express();
app.use(express.json());

function bearerToken(req: express.Request): string | undefined {
  const auth = req.headers["authorization"];
  return auth?.startsWith("Bearer ") ? auth.slice(7) : undefined;
}

// SSE sessions: keyed by sessionId so POST /mcp?sessionId=... can route back.
const sseSessions = new Map<string, SSEServerTransport>();

// GET /mcp — SSE transport (LM Studio and other SSE clients).
app.get("/mcp", async (req, res) => {
  const transport = new SSEServerTransport("/mcp", res);
  const server = createServer({ braveApiKey: bearerToken(req) });
  sseSessions.set(transport.sessionId, transport);
  transport.onclose = () => sseSessions.delete(transport.sessionId);
  await server.connect(transport);
});

// POST /mcp — SSE message delivery (sessionId present) or StreamableHTTP (no sessionId).
app.post("/mcp", async (req, res) => {
  const sessionId = req.query["sessionId"] as string | undefined;

  if (sessionId) {
    // SSE client posting a message into an existing session.
    const transport = sseSessions.get(sessionId);
    if (!transport) {
      res.status(404).json({ error: "SSE session not found" });
      return;
    }
    await transport.handlePostMessage(req, res, req.body);
    return;
  }

  // No sessionId → stateless StreamableHTTP (Claude Desktop, curl, etc.).
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
  });
  const server = createServer({ braveApiKey: bearerToken(req) });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

app.listen(PORT, () => {
  console.error(`Scry MCP HTTP server listening on http://localhost:${PORT}/mcp`);
});
