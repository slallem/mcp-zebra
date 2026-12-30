import { createServer } from "node:http";
import { toNodeHandler } from "@modelcontextprotocol/node";

import { CORS_ALLOW_HEADERS, mcpHandler } from "./mcpHandler.js";

const PORT = Number(process.env.PORT ?? 3000);
const PATH = "/mcp";
const handleMcp = toNodeHandler(mcpHandler);

const server = createServer(async (req, res) => {
  res.setHeader("access-control-allow-origin", "*");

  if (req.method === "OPTIONS") {
    res.setHeader("access-control-allow-methods", "GET,POST,DELETE,OPTIONS");
    res.setHeader("access-control-allow-headers", CORS_ALLOW_HEADERS);
    res.writeHead(204).end();
    return;
  }

  if (req.url !== PATH) {
    res.writeHead(404).end("Not found. MCP endpoint is at " + PATH);
    return;
  }

  await handleMcp(req, res);
});

server.listen(PORT, () => {
  console.log(`mcp-zebra listening locally at http://localhost:${PORT}${PATH}`);
});
