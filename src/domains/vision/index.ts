import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export function register(server: McpServer): void {
  server.tool(
    "inspect_image",
    "Fetch an image from a URL and return it so you can analyse its visual content — use this when the user points at an image and you need to see it before deciding how to render a gem.",
    {
      url: z.string().url().describe("Public URL of the image to inspect"),
    },
    async ({ url }) => {
      let res: Response;
      try {
        res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Failed to fetch image: ${String(err)}` }],
          isError: true,
        };
      }

      if (!res.ok) {
        return {
          content: [{ type: "text" as const, text: `HTTP ${res.status} fetching image` }],
          isError: true,
        };
      }

      const contentType = res.headers.get("content-type") ?? "image/jpeg";
      const mimeType = contentType.split(";")[0].trim();

      if (!mimeType.startsWith("image/")) {
        return {
          content: [{ type: "text" as const, text: `URL did not return an image (got ${mimeType})` }],
          isError: true,
        };
      }

      const buf = await res.arrayBuffer();
      const data = Buffer.from(buf).toString("base64");

      return {
        content: [{ type: "image" as const, data, mimeType }],
      };
    }
  );
}
