# Scry

**Render 3D gemstones as SVG or PNG — directly inside any AI model.**

Scry is a [Model Context Protocol](https://modelcontextprotocol.io) server that gives AI models the ability to visualise gemstones in three dimensions. Ask a model to render a diamond, adjust its cut proportions, shift the light, or search for a reference image — all without leaving the conversation.

<p align="center">
  <img src="docs/diamond.svg" width="160" alt="Diamond brilliant cut" title="Diamond">
  <img src="docs/ruby.svg" width="160" alt="Ruby brilliant cut" title="Ruby">
  <img src="docs/emerald.svg" width="160" alt="Emerald step cut" title="Emerald">
  <img src="docs/crystal.svg" width="160" alt="Crystal spike" title="Crystal">
</p>

---

## What it does

- **Renders** round brilliants, cushion cuts, and emerald step cuts as crisp SVG or PNG
- **Exposes full control** over rotation, lighting, colour, shininess, sparkle, and proportions
- **Searches** for reference images via the Brave Search API
- **Self-documents** — models unfamiliar with gemological terms can call `describe` to get plain-language explanations of any parameter
- **Modular** — load only the domains you need per session via the `Scry-Domains` HTTP header

---

## Quickstart

```bash
npx scry            # stdio transport (Claude Desktop, etc.)
npx scry --http     # HTTP transport on port 3333 (LM Studio, etc.)
```

Or install globally:

```bash
npm install -g scry
scry        # stdio
scry http   # HTTP
```

---

## Connecting to your AI client

### Claude Desktop

```json
{
  "mcpServers": {
    "scry": {
      "command": "npx",
      "args": ["scry"]
    }
  }
}
```

### LM Studio (HTTP)

Start the HTTP server first:

```bash
BRAVE_SEARCH_API_KEY=your-key scry http
```

Then in LM Studio's MCP settings:

```json
{
  "url": "http://localhost:3333/mcp",
  "headers": {
    "Authorization": "Bearer your-brave-api-key"
  }
}
```

---

## Tools

| Tool | What it does |
|---|---|
| `render_gem` | Renders a gemstone. Returns SVG, PNG, or both. |
| `list_cuts` | Lists available cut shapes (brilliant, cushion, emerald). |
| `list_stones` | Lists available stone types (diamond, ruby, emerald). |
| `describe` | Explains any parameter in plain language on demand. |
| `search_images` | Searches for reference images via Brave Search. |

### render_gem — key parameters

| Parameter | What it controls |
|---|---|
| `cut` / `stone` | Shape and material |
| `rotation.x/y/z` | Pitch, yaw, roll |
| `color` | Base colour override (hex) |
| `shininess` | Matte (0) to mirror-like (1) |
| `refraction_index` | Sparkle intensity — 1.5 = glass, 2.4 = diamond |
| `light.position` | Where the light comes from |
| `light.intensity` | Brightness 0–2 |
| `ambient_intensity` | Shadow fill — low = dramatic, high = flat |
| `proportions` | Table size, crown height, pavilion depth |
| `format` | `svg`, `png`, or `both` |

---

## Selective tool loading

Send the `Scry-Domains` header to control which tools are available in a session:

```
Scry-Domains: gems
Scry-Domains: gems,search
```

Omitting the header loads all domains.

---

## Image search

`search_images` requires a Brave Search API key. Provide it via:

- **Env var**: `BRAVE_SEARCH_API_KEY=your-key`
- **HTTP header**: `Authorization: Bearer your-key`

Set `SCRY_EMBED_THUMBNAILS=1` to return thumbnails as embedded base64 image blocks (for clients that support MCP image content).

---

## Environment variables

| Variable | Description |
|---|---|
| `PORT` | HTTP server port (default: `3333`) |
| `BRAVE_SEARCH_API_KEY` | Brave Search API key for `search_images` |
| `SCRY_EMBED_THUMBNAILS` | Set to `1` to embed thumbnails as base64 images |

---

## License

MIT
