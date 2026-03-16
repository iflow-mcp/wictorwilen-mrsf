/**
 * @mrsf/mcp — CLI entry-point.
 *
 * Starts the MRSF MCP server with either stdio (default) or SSE transport.
 *
 * Usage:
 *   mrsf-mcp                      # stdio transport (Claude Desktop / Cursor)
 *   mrsf-mcp --transport sse      # SSE transport on --port 3001
 *   mrsf-mcp --transport sse --port 8080
 */

import { createMrsfServer } from "./server.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import http from "node:http";

// ── Arg parsing ──────────────────────────────────────────────────────
const args = process.argv.slice(2);

function getArg(name: string): string | undefined {
  const idx = args.indexOf(`--${name}`);
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : undefined;
}

const hasFlag = (name: string): boolean => args.includes(`--${name}`);

// ── Main ──────────────────────────────────────────────────────────────
async function main() {
  const transport = getArg("transport") ?? "stdio";
  const port = parseInt(getArg("port") ?? "3001", 10);

  const server = createMrsfServer();

  if (transport === "stdio") {
    // stdio transport
    const stdioTransport = new StdioServerTransport();
    await server.connect(stdioTransport);
  } else if (transport === "sse") {
    // SSE transport over HTTP
    let sseTransport: SSEServerTransport | null = null;

    const handler = async (req: any, res: any) => {
      const url = new URL(req.url || "", `http://${req.headers.host}`);
      if (url.pathname === "/sse") {
        sseTransport = new SSEServerTransport("/messages", res);
        await server.connect(sseTransport);
      } else if (sseTransport) {
        await sseTransport.handlePostMessage(req, res);
      } else {
        res.writeHead(404).end();
      }
    };

    const httpServer = http.createServer(handler);
    httpServer.listen(port, () => {
      console.error(`MRSF MCP server (SSE) listening on http://localhost:${port}/sse`);
    });
  } else {
    console.error(`Unknown transport: ${transport}. Use 'stdio' or 'sse'.`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});