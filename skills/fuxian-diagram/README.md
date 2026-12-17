# Fuxian Diagram

English · [简体中文](README.zh-CN.md)

Use this companion skill to write Markdown diagrams that [Fuxian](https://github.com/def-peter/fuxian) renders directly. Keep the source alongside your text and edit it without managing separate images.

**[Explore Fuxian](https://github.com/def-peter/fuxian) · [Download the reader](https://github.com/def-peter/fuxian/releases/latest) · [Report an issue](https://github.com/def-peter/fuxian/issues)**

## Install

With Node.js and npm available, run:

```bash
npx skills add def-peter/fuxian --skill fuxian-diagram
```

Choose your agent and installation scope when prompted. The [skills CLI](https://github.com/vercel-labs/skills) supports agents including Claude Code, Codex, and Cursor; rendering capabilities depend on the environment you use.

List available skills before installing:

```bash
npx skills add def-peter/fuxian --list
```

Update installed skills:

```bash
npx skills update
```

The skill supplies instructions and references. Install Fuxian separately to read the generated Markdown and export it as PDF. Other readers may support only some of the four diagram formats.

## Using the skill

Mix `plantuml` (also `puml`), `mermaid`, `vega-lite` and `infographic` blocks in one document. Your AI tool chooses the layout and detail level. You can specify any of these formats, a theme or a palette.

When both PlantUML and Mermaid fit, the skill prefers PlantUML. New PlantUML diagrams default to `mars` and new Vega-Lite charts to Ant Design colors. Your choices take priority.

**Privacy.** Fuxian sends PlantUML source to the configured server, which is public by default. Configure a local or approved private server before opening private diagrams. The other three engines run locally. Infographic may fetch resources from approved services.

## Try it

- “Add diagrams to this design document. Choose the parts that are hardest to understand and place the diagrams beside the relevant text.”
- “Explain this approval process, including rejection and resubmission paths. Choose a suitable diagram.”
- “Use this monthly revenue CSV to show the trend and compare regions, using Ant Design colors.”

You can also explicitly ask your agent to use `fuxian-diagram`.

## Read the result in Fuxian

Fuxian is a Markdown desktop reader for Windows and macOS. It renders all four diagram formats within the document and supports PDF export. These screenshots show examples of the reader's rendering capabilities; they are not a guarantee of identical skill output.

![PlantUML source and rendered diagram in Fuxian](https://raw.githubusercontent.com/def-peter/fuxian/main/docs/assets/readme/en/05-plantuml.png)

![Vega-Lite dashboard in Fuxian](https://raw.githubusercontent.com/def-peter/fuxian/main/docs/assets/readme/en/06-vega-lite.png)

## Documentation

- [Skill instructions](SKILL.md)
- [PlantUML](references/plantuml.md) · [Mermaid](references/mermaid.md) · [Vega-Lite](references/vega-lite.md) · [AntV Infographic](references/infographic.md)

## License

Created by Peter Li. Released under the [MIT License](LICENSE).
