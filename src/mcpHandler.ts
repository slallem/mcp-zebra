import { createMcpHandler } from "@modelcontextprotocol/server";

import { createMcpServer } from "./mcpServer.js";

/** CORS request headers browser-based MCP clients need. Keep terraform/apigateway.tf in sync. */
export const CORS_ALLOW_HEADERS = "content-type,mcp-protocol-version,mcp-session-id,mcp-method,mcp-name";

/**
 * Stateless MCP entry point shared by the Lambda and local servers. Serves the
 * 2026-07-28 protocol and, through the SDK's default stateless fallback,
 * 2025-era clients. A fresh McpServer is built for every request.
 *
 * API Gateway + Lambda buffers whole responses, so nothing may stream:
 * `responseMode: "json"` keeps tool responses as plain JSON, and
 * `maxSubscriptions: 0` rejects `subscriptions/listen`, which would otherwise
 * hold an SSE stream open until the Lambda timed out.
 */
export const mcpHandler = createMcpHandler(createMcpServer, {
  responseMode: "json",
  maxSubscriptions: 0,
});
