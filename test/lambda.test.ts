import assert from "node:assert/strict";
import { test } from "node:test";

import { handler } from "../src/lambda.js";

const PROTOCOL = "2026-07-28";

async function send(method: string, body?: unknown, extraHeaders: Record<string, string> = {}) {
  const event = {
    rawPath: "/mcp",
    rawQueryString: "",
    isBase64Encoded: false,
    headers: {
      host: "localhost",
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      ...extraHeaders,
    },
    requestContext: { domainName: "localhost", http: { method } },
    body: body === undefined ? undefined : JSON.stringify(body),
  };
  return handler(event as never, {} as never);
}

/** Sends a JSON-RPC request in either protocol era and requires a plain JSON answer. */
async function rpc(era: "2025" | "2026", method: string, params: Record<string, unknown> = {}) {
  const modern = era === "2026";
  const meta = {
    "io.modelcontextprotocol/protocolVersion": PROTOCOL,
    "io.modelcontextprotocol/clientInfo": { name: "test", version: "1" },
    "io.modelcontextprotocol/clientCapabilities": {},
  };
  const headers: Record<string, string> = modern
    ? { "mcp-protocol-version": PROTOCOL, "mcp-method": method }
    : {};
  if (modern && typeof params.name === "string") headers["mcp-name"] = params.name;

  const response = await send(
    "POST",
    { jsonrpc: "2.0", id: 1, method, params: modern ? { ...params, _meta: meta } : params },
    headers
  );
  assert.equal(response.statusCode, 200, response.body);
  assert.match(String(response.headers?.["content-type"]), /^application\/json/);
  return JSON.parse(response.body as string).result;
}

for (const era of ["2025", "2026"] as const) {
  test(`${era}: the four tools answer in plain JSON`, async () => {
    const call = (name: string, args: unknown) => rpc(era, "tools/call", { name, arguments: args });

    assert.equal((await rpc(era, "tools/list")).tools.length, 4);
    const checked = await call("validate_gtin", { code: "4006381333931" });
    assert.equal(JSON.parse(checked.content[0].text).valid, true);
    const generated = await call("generate_gtin", { length: 13 });
    assert.equal(JSON.parse(generated.content[0].text).gtin.length, 13);
    const image = await call("generate_barcode_image", { code: "4006381333931", barcodeType: "ean13" });
    const png = image.content.find((c: { type: string }) => c.type === "image");
    const decoded = await call("decode_barcode_image", { imageBase64: png.data });
    assert.equal(JSON.parse(decoded.content[0].text).text, "4006381333931");
  });
}

test("GET and DELETE are refused instead of opening a stream", async () => {
  for (const method of ["GET", "DELETE"]) {
    assert.equal((await send(method)).statusCode, 405, method);
  }
});
