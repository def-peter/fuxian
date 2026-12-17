# Fuxian Diagram

[English](README.md) · 简体中文

用这款配套 Skill，让 AI 直接在 Markdown 中写入[浮现](https://github.com/def-peter/fuxian)能渲染的图形代码块。图形源码和正文放在一起，后续修改无需维护单独的图片文件。

**[了解浮现](https://github.com/def-peter/fuxian) · [下载阅读器](https://github.com/def-peter/fuxian/releases/latest) · [反馈问题](https://github.com/def-peter/fuxian/issues)**

## 安装

准备好 Node.js 和 npm，运行：

```bash
npx skills add def-peter/fuxian --skill fuxian-diagram
```

根据提示选择使用的 AI 工具和安装范围。[skills CLI](https://github.com/vercel-labs/skills) 支持 Claude Code、Codex、Cursor 等工具；实际渲染能力取决于你的运行环境。

安装前查看仓库中的 Skill：

```bash
npx skills add def-peter/fuxian --list
```

更新已安装的 Skill：

```bash
npx skills update
```

Skill 提供创作指令和参考资料。阅读生成的 Markdown、导出 PDF 时，可另行安装浮现。其他阅读器可能只支持其中一部分图形格式。

## 使用方式

同一份 Markdown 可以混用 `plantuml`（也支持 `puml`）、`mermaid`、`vega-lite` 和 `infographic` 代码块。AI 根据内容决定怎么画、展开到什么程度。你也可以直接指定引擎、主题或配色。

PlantUML 和 Mermaid 都适用时，优先选 PlantUML。新图默认使用 PlantUML 的 `mars` 主题或 Vega-Lite 的 Ant Design 配色。你指定的主题或配色优先。

**隐私提醒**　浮现会将 PlantUML 源码发送到配置的渲染服务，默认使用公共服务。打开内部文档前，请先配置本地或获准的私有服务。其他三种引擎在本地运行，Infographic 可能从获准的服务加载资源。

## 试着这样说

- “给这份设计文档配图，选出最难理解的部分，把图放在对应内容旁边。”
- “解释这个审批流程，保留驳回和重新提交的分支，帮我选择合适的图形。”
- “根据这份月度营收 CSV 展示趋势和地区差异，优先使用 Ant Design 配色。”

也可以明确告诉 AI：使用 `fuxian-diagram`。

## 在浮现中阅读

浮现是面向 Windows 和 macOS 的 Markdown 桌面阅读器，可在同一篇文档中渲染这四类图形，并导出 PDF。以下截图展示阅读器的渲染能力，不代表 Skill 每次都会生成相同内容与样式。

![浮现中的 PlantUML 源码与图形](https://raw.githubusercontent.com/def-peter/fuxian/main/docs/assets/readme/zh/05-plantuml.png)

![浮现中的 Vega-Lite 数据看板](https://raw.githubusercontent.com/def-peter/fuxian/main/docs/assets/readme/zh/06-vega-lite.png)

## 文档

- [Skill 执行指令](SKILL.md)
- [PlantUML](references/plantuml.md) · [Mermaid](references/mermaid.md) · [Vega-Lite](references/vega-lite.md) · [AntV Infographic](references/infographic.md)

## 许可证

由 Peter Li 创作，使用 [MIT 许可证](LICENSE)。
