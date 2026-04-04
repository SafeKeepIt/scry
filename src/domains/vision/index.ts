import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Logger } from "pino";
import sharp from "sharp";

const MAX_DIMENSION = 512;

export function register(server: McpServer, logger: Logger): void {
  const log = logger.child({ name: "scry.domain.vision" });
  server.tool(
    "inspect_image",
    "Fetch an image from a URL and return it so you can analyse its visual content. Use this when the user points at a gem image and wants it rendered. After calling this, extract: cut style (brilliant, emerald, or cushion), stone type (e.g. 'sapphire'), base color, highlight color, shadow color, shininess, refraction_index, and if visible: transmission, thickness, attenuation_color, attenuation_distance, and dispersion — then pass all of those directly to render_gem. If the stone is unrecognised, use its name as-is and provide all colour and optical parameters so render_gem can synthesise it.",
    {
      url: z.string().describe("Public URL of the image to inspect"),
    },
    async ({ url }) => {
      log.debug({ url }, "fetching image");
      let res: Response;
      try {
        res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      } catch (err) {
        const reason = String(err);
        log.warn({ url, err }, "fetch failed");
        const hint = reason.includes("timeout") ? " The server took too long to respond." :
                     reason.includes("ENOTFOUND") ? " The hostname could not be resolved — check the URL." :
                     reason.includes("ECONNREFUSED") ? " The connection was refused — the server may be down." : "";
        return {
          content: [{ type: "text" as const, text: `Could not load image from ${url}: ${reason}.${hint} Try a different URL.` }],
          isError: true,
        };
      }

      log.debug({ url, status: res.status, contentType: res.headers.get("content-type") }, "image fetched");
      if (!res.ok) {
        log.warn({ url, status: res.status }, "non-OK response");
        const hint = res.status === 403 ? " The server denied access — the image may require authentication or a signed URL." :
                     res.status === 404 ? " The image was not found — it may have been removed or the URL is wrong." :
                     res.status === 429 ? " The server is rate-limiting requests — try again shortly." : "";
        return {
          content: [{ type: "text" as const, text: `Server returned ${res.status} for ${url}.${hint} Try a different URL.` }],
          isError: true,
        };
      }

      const contentType = res.headers.get("content-type") ?? "image/jpeg";
      const mimeType = contentType.split(";")[0].trim();

      if (!mimeType.startsWith("image/")) {
        const hint = mimeType === "text/html" ? " The URL points to a webpage, not a direct image link. Try right-clicking the image and copying the image URL directly." : "";
        return {
          content: [{ type: "text" as const, text: `URL returned ${mimeType} instead of an image.${hint}` }],
          isError: true,
        };
      }

      let raw: Buffer;
      try {
        raw = Buffer.from(await res.arrayBuffer());
      } catch (err) {
        return {
          content: [{ type: "text" as const, text: `Failed to read image body from ${url}: ${String(err)}` }],
          isError: true,
        };
      }

      let buf: Buffer;
      try {
        const image = sharp(raw);
        const { width = 0, height = 0 } = await image.metadata();
        buf = width > MAX_DIMENSION || height > MAX_DIMENSION
          ? await image.resize(MAX_DIMENSION, MAX_DIMENSION, { fit: "inside" }).toBuffer()
          : raw;
      } catch (err) {
        log.error({ url, err }, "image processing failed");
        return {
          content: [{ type: "text" as const, text: `Failed to process image from ${url}: ${String(err)}` }],
          isError: true,
        };
      }

      return {
        content: [
          { type: "text" as const, text: url },
          { type: "image" as const, data: buf.toString("base64"), mimeType },
        ],
      };
    }
  );
}
