# Vega-Lite in Fuxian

[Official documentation](https://vega.github.io/vega-lite/) · [Specification](https://vega.github.io/vega-lite/docs/spec.html)

- Use JSON in a `vega-lite` block. External data loading, image marks and mark hyperlinks are blocked. Embed data in `data.values` or inline named `datasets`.
- The reader captures the initial state of selections and parameters. Live filtering and brushing are unavailable. Authored text tooltips work on screen and disappear in PDF.
- For `"container"` sizing, width follows the document column and height follows the reading viewport. Paper preview and PDF reuse the rendered snapshot.

```vega-lite
{
  "data": { "values": [{ "team": "A", "count": 5 }, { "team": "B", "count": 8 }] },
  "mark": { "type": "bar", "color": "#1677FF" },
  "encoding": {
    "x": { "field": "team", "type": "nominal" },
    "y": { "field": "count", "type": "quantitative" }
  }
}
```
