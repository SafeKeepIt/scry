#!/usr/bin/env node

import express from "express";
import pinoHttp from "pino-http";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import { createServer } from "./server";
import { logger } from "./logger";

const PORT = parseInt(process.env.PORT ?? "3333", 10);

const app = express();
app.use(express.json());
app.use(pinoHttp({
  logger,
  serializers: {
    req(req) {
      return { method: req.method, url: req.url, body: req.raw.body };
    },
  },
}));

// SSE sessions: keyed by sessionId so POST /mcp?sessionId=... can route back.
const sseSessions = new Map<string, SSEServerTransport>();

// GET /mcp — SSE transport (LM Studio and other SSE clients).
app.get("/mcp", async (_req, res) => {
  const transport = new SSEServerTransport("/mcp", res);
  const server = createServer(logger);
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
  const server = createServer(logger);
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

process.on("uncaughtException", (err) => {
  logger.fatal({ err }, "Uncaught exception");
  process.exit(1);
});

process.on("unhandledRejection", (err) => {
  logger.fatal({ err }, "Unhandled rejection");
  process.exit(1);
});

app.listen(PORT, () => {
  logger.info({ port: PORT }, `Scry MCP HTTP server listening`);
});
