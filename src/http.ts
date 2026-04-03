#!/usr/bin/env node

import express from "express";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createServer } from "./server";

const PORT = parseInt(process.env.PORT ?? "3333", 10);

const app = express();
app.use(express.json());

// Each request gets its own stateless transport instance —
// LM Studio connects once per call, not a persistent session.
app.all("/mcp", async (req, res) => {
  const server = createServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless
  });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
});

app.listen(PORT, () => {
  console.error(`Scry MCP HTTP server listening on http://localhost:${PORT}/mcp`);
});
