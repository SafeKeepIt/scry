import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

export interface SearchOpts {
  braveApiKey?: string;
}

export function register(server: McpServer, opts: SearchOpts = {}): void {
  server.tool(
    "search_images",
    "Search the web for reference images. Use this to find pictures to base a gem rendering on. Returns titles, page links, and thumbnail URLs.",
    {
      query: z.string().describe("Image search query"),
      count: z.number().int().min(1).max(200).default(5)
        .describe("Number of results to return (1–200)"),
      safesearch: z.enum(["off", "strict"]).default("strict")
        .describe("Safe search: 'strict' removes adult content, 'off' allows all legal content"),
    },
    async ({ query, count, safesearch }) => {
      const apiKey = opts.braveApiKey ?? process.env.BRAVE_SEARCH_API_KEY;
      if (!apiKey) {
        return {
          content: [{ type: "text" as const, text: "BRAVE_SEARCH_API_KEY environment variable is not set." }],
          isError: true,
        };
      }

      const url = new URL("https://api.search.brave.com/res/v1/images/search");
      url.searchParams.set("q", query);
      url.searchParams.set("count", String(count));
      url.searchParams.set("safesearch", safesearch);

      const res = await fetch(url.toString(), {
        headers: {
          "Accept": "application/json",
          "X-Subscription-Token": apiKey,
        },
      });

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        return {
          content: [{ type: "text" as const, text: `Brave API error: ${res.status} ${res.statusText}\n${body}` }],
          isError: true,
        };
      }

      const data = await res.json() as {
        results?: Array<{
          title: string;
          url: string;
          source: string;
          thumbnail?: { src: string };
          properties?: { url: string; width?: number; height?: number };
        }>;
      };

      const raw = data.results ?? [];
      const embedThumbnails = process.env.SCRY_EMBED_THUMBNAILS === "1";

      const thumbnails = embedThumbnails
        ? await Promise.all(
            raw.map(async (r) => {
              const src = r.thumbnail?.src;
              if (!src) return null;
              try {
                const tr = await fetch(src);
                if (!tr.ok) return null;
                const ct = tr.headers.get("content-type") ?? "image/jpeg";
                const mimeType = ct.split(";")[0].trim();
                const buf = await tr.arrayBuffer();
                return { mimeType, data: Buffer.from(buf).toString("base64") };
              } catch {
                return null;
              }
            })
          )
        : raw.map(() => null);

      const content: Array<
        | { type: "text"; text: string }
        | { type: "image"; data: string; mimeType: string }
      > = [];

      content.push({
        type: "text",
        text: JSON.stringify(
          raw.map((r) => ({
            title: r.title,
            page_url: r.url,
            source: r.source,
            image_url: r.properties?.url ?? null,
            thumbnail_url: embedThumbnails ? null : (r.thumbnail?.src ?? null),
            width: r.properties?.width ?? null,
            height: r.properties?.height ?? null,
          })),
          null, 2
        ),
      });

      for (const thumb of thumbnails) {
        if (thumb) {
          content.push({ type: "image", data: thumb.data, mimeType: thumb.mimeType });
        }
      }

      return { content };
    }
  );
}
