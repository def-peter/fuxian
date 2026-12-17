# AntV Infographic in Fuxian

[Official documentation and templates](https://infographic.antv.vision/)

- If a template is missing or omits content, check the exact name and data fields against the bundled version. Fuxian supports built-in templates, custom designs and themes.
- In `compare-quadrant-quarter-simple-card`, a long title can wrap over the description. Increasing `design.item.width` to 260 fixed the affected English example in Fuxian with Infographic 0.2.20.
- Resource downloads are restricted. An unavailable icon may be missing even when the rest renders. Use a bundled `lucide/...` or `mdi/...` icon for offline use.
- On-screen animations become static in PDF. Keep information needed in print visible in the static frame.

```infographic
infographic list-row-simple-horizontal-arrow
data
  lists
    - label Draft
    - label Review
    - label Publish
```
