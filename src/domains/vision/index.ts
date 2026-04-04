import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import sharp from "sharp";

const MAX_DIMENSION = 512;

export function register(server: McpServer): void {
  server.tool(
    "inspect_image",
    "Fetch an image from a URL and return it so you can analyse its visual content. Use this when the user points at a gem image and wants it rendered. After calling this, extract: cut style (brilliant, emerald, or cushion), stone type (e.g. 'sapphire' — use 'unknown gem' if unrecognised), dominant colour as a hex code, and any visible proportions such as table size or depth — then pass those directly to render_gem.",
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

      const raw = Buffer.from(await res.arrayBuffer());
      const image = sharp(raw);
      const { width = 0, height = 0 } = await image.metadata();

      const buf = width > MAX_DIMENSION || height > MAX_DIMENSION
        ? await image.resize(MAX_DIMENSION, MAX_DIMENSION, { fit: "inside" }).toBuffer()
        : raw;

      return {
        content: [
          { type: "text" as const, text: url },
          { type: "image" as const, data: buf.toString("base64"), mimeType },
        ],
      };
    }
  );
}
