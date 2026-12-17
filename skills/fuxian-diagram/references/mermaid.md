# Mermaid in Fuxian

[Official documentation](https://mermaid.js.org/) · [Syntax reference](https://mermaid.js.org/intro/syntax-reference.html)

- Fuxian uses the bundled Mermaid runtime with strict security and sanitizes the output. JavaScript click callbacks are disabled. Keep essential information visible in the diagram.
- If the online editor accepts a declaration that Fuxian rejects, check the bundled Mermaid version and any required extensions. The separate ZenUML integration is unavailable in Fuxian.

```mermaid
flowchart LR
  A[Draft] --> B[Review]
```
