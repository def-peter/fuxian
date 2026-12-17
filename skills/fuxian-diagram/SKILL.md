---
name: fuxian-diagram
description: Create or edit diagrams and charts in Markdown for Fuxian (浮现). Use when writing Fuxian diagram blocks or troubleshooting how the reader renders them.
metadata:
  version: '1.2.1'
---

# Fuxian Diagram

Write editable fenced code blocks directly in the Markdown document. Fuxian renders them together, supports full-screen viewing and PDF export, and needs no separate image files. Create images or a preview when requested. Choose the content, level of detail and layout to suit the reader.

| Engine           | Fence language       | Rendering                               | Reference                                                                                      |
| ---------------- | -------------------- | --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| PlantUML         | `plantuml` or `puml` | Configured server                       | [Compatibility](references/plantuml.md) · [Official docs](https://plantuml.com/)               |
| Mermaid          | `mermaid`            | Local                                   | [Compatibility](references/mermaid.md) · [Official docs](https://mermaid.js.org/)              |
| Vega-Lite        | `vega-lite`          | Local                                   | [Compatibility](references/vega-lite.md) · [Official docs](https://vega.github.io/vega-lite/)  |
| AntV Infographic | `infographic`        | Local with restricted resource fetching | [Compatibility](references/infographic.md) · [Official docs](https://infographic.antv.vision/) |

Fuxian leaves `d2`, `markmap` and `vega` blocks as code. Its document outline comes from Markdown headings.

**PlantUML privacy.** Opening a document in Fuxian sends PlantUML source to the configured server, public by default. Local validation does not change that setting. For private material, use a local or approved private server and flag this requirement when delivering PlantUML source.

## Defaults for new diagrams

Follow the user's engine, theme and color choices. Preserve existing styling when editing unless asked to change it.

- When PlantUML and Mermaid both fit the requirements, prefer PlantUML.
- With no requested palette or theme, use `!theme mars` in PlantUML.
- With no requested palette or theme, use [Ant Design colors](https://ant.design/docs/spec/colors) in Vega-Lite. Choose suitable hex values directly, such as `#1677FF`, `#13C2C2` or `#722ED1`. Vega-Lite has no built-in `antd` scheme.
