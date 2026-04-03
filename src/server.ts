import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getCut, listCuts } from "./gems/cuts/index";
import { getStone, listStones } from "./gems/stones";
import { renderGem } from "./renderer";
import { RenderParams } from "./types";

export function createServer(opts: { braveApiKey?: string } = {}): McpServer {
  const server = new McpServer({
    name: "scry",
    version: "1.0.0",
  });

  server.tool(
    "render_gem",
    "Render a 3D gemstone. Returns SVG, PNG (as base64 image), or both.",
    {
      cut: z.string().describe("Cut name: 'brilliant', 'cushion', or 'emerald'"),
      stone: z.string().describe("Stone name: 'diamond', 'ruby', or 'emerald'"),

      rotation: z.object({
        x: z.number().default(0).describe("X rotation in degrees"),
        y: z.number().default(0).describe("Y rotation in degrees"),
        z: z.number().default(0).describe("Z rotation in degrees"),
      }).default({}),

      light: z.object({
        position: z.object({
          x: z.number().default(1),
          y: z.number().default(2),
          z: z.number().default(3),
        }).default({}),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#ffffff")
          .describe("Light colour as hex"),
        intensity: z.number().min(0).max(2).default(1.0)
          .describe("Light intensity 0–2"),
      }).default({}),

      ambient_intensity: z.number().min(0).max(1).default(0.15)
        .describe("Ambient fill intensity 0–1"),

      color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()
        .describe("Override stone base colour"),
      shininess: z.number().min(0).max(1).optional()
        .describe("Override shininess 0–1 (controls highlight spread)"),
      refraction_index: z.number().min(1).max(3).optional()
        .describe("Override IOR 1–3 (higher = more sparkle and dispersion)"),

      proportions: z.object({
        table_size: z.number().min(0.1).max(0.9).optional()
          .describe("Table width as fraction of girdle diameter"),
        crown_height: z.number().min(0.05).max(0.8).optional()
          .describe("Crown height as fraction of girdle radius"),
        pavilion_depth: z.number().min(0.3).max(1.5).optional()
          .describe("Pavilion depth as fraction of girdle radius"),
      }).optional(),

      format: z.enum(["svg", "png", "both"]).default("svg")
        .describe("Output format"),
      size: z.number().int().min(64).max(2048).default(200)
        .describe("Output dimensions in pixels"),
      background: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#ffffff")
        .describe("Background colour"),
    },
    async ({
      cut, stone, rotation, light, ambient_intensity,
      color, shininess, refraction_index, proportions,
      format, size, background,
    }) => {
      const cutGeometry = getCut(cut, proportions ? {
        tableSize: proportions.table_size,
        crownHeight: proportions.crown_height,
        pavilionDepth: proportions.pavilion_depth,
      } : undefined);

      if (!cutGeometry) {
        return {
          content: [{ type: "text" as const, text: `Unknown cut: '${cut}'. Use list_cuts.` }],
          isError: true,
        };
      }

      const stoneMaterial = getStone(stone);
      if (!stoneMaterial) {
        return {
          content: [{ type: "text" as const, text: `Unknown stone: '${stone}'. Use list_stones.` }],
          isError: true,
        };
      }

      const params: RenderParams = {
        cut,
        stone: stoneMaterial,
        rotation,
        light: {
          position: light.position,
          color: light.color,
          intensity: light.intensity,
        },
        ambientIntensity: ambient_intensity,
        colorOverride: color,
        shininess,
        refractionIndex: refraction_index,
        proportions: proportions ? {
          tableSize: proportions.table_size,
          crownHeight: proportions.crown_height,
          pavilionDepth: proportions.pavilion_depth,
        } : undefined,
        format,
        size,
        background,
      };

      const result = renderGem(cutGeometry, params);
      const content: Array<
        | { type: "text"; text: string }
        | { type: "image"; data: string; mimeType: string }
      > = [];

      if (result.svg) {
        content.push({ type: "text", text: result.svg });
      }
      if (result.png) {
        content.push({
          type: "image",
          data: result.png.toString("base64"),
          mimeType: "image/png",
        });
      }

      return { content };
    }
  );

  server.tool(
    "search_images",
    "Search for images using Brave Search. Requires BRAVE_SEARCH_API_KEY env var.",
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

  server.tool(
    "list_cuts",
    "List available gem cuts with descriptions and face counts",
    {},
    async () => {
      const cuts = listCuts();
      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify(
            cuts.map((c) => ({
              name: c.name,
              description: c.description,
              faces: c.faces.length,
              vertices: c.vertices.length,
            })),
            null, 2
          ),
        }],
      };
    }
  );

  server.tool(
    "list_stones",
    "List available stone types with colours, shininess, and index of refraction",
    {},
    async () => {
      const stones = listStones();
      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify(
            stones.map((s) => ({
              name: s.name,
              displayName: s.displayName,
              baseColor: s.baseColor,
              shininess: s.shininess,
              ior: s.ior,
            })),
            null, 2
          ),
        }],
      };
    }
  );

  return server;
}
