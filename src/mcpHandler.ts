import {
  createMcpHandler,
  isLegacyRequest,
  WebStandardStreamableHTTPServerTransport,
} from "@modelcontextprotocol/server";

import { createMcpServer } from "./mcpServer.js";

/** CORS request headers browser-based MCP clients need. Keep terraform/apigateway.tf in sync. */
export const CORS_ALLOW_HEADERS = "content-type,mcp-protocol-version,mcp-session-id,mcp-method,mcp-name";

/** 2026-07-28 requests. 2025-era ones are served by `handleLegacy` below. */
const modern = createMcpHandler(createMcpServer, {
  legacy: "reject",
  responseMode: "json",
  maxSubscriptions: 0,
});

/**
 * 2025-era requests. The SDK's built-in stateless fallback always answers in
 * SSE format, so this wires the transport by hand to get plain JSON.
 */
async function handleLegacy(request: Request): Promise<Response> {
  // Without sessions there is nothing to GET or DELETE, and a GET stream
  // would hang a buffered Lambda.
  if (request.method !== "POST") {
    return Response.json(
      { jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed." }, id: null },
      { status: 405, headers: { allow: "POST" } }
    );
  }

  const server = createMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  try {
    await server.connect(transport);
    return await transport.handleRequest(request);
  } finally {
    await server.close();
  }
}

/**
 * Stateless MCP entry point shared by the Lambda and local servers. A fresh
 * McpServer is built for every request.
 *
 * API Gateway + Lambda buffers whole responses, so nothing may stream: both
 * protocol eras answer with plain JSON, and `subscriptions/listen` is rejected
 * (`maxSubscriptions: 0`) because it would hold a stream open until the Lambda
 * timed out.
 */
export const mcpHandler = {
  async fetch(request: Request): Promise<Response> {
    return (await isLegacyRequest(request)) ? handleLegacy(request) : modern.fetch(request);
  },
};
