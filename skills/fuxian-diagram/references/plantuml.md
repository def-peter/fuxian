# PlantUML in Fuxian

[Official language reference](https://plantuml.com/) · [Themes](https://plantuml.com/theme)

Fuxian sends `plantuml` and `puml` blocks to its configured server. The public server is the default. For internal diagrams, configure a local or approved private server before opening the document.

- If a diagram works locally but fails in Fuxian, check the server's availability, version, fonts and include libraries. Installing a font locally only helps a renderer running on that machine.
- If the theme is missing, put it in the source. Fuxian preserves authored styles and does not apply its application theme to the diagram.
- When a label appears between two connectors, check hidden layout links. In a Fuxian example, removing the hidden chain between independent inputs let them sit side by side and brought labels back to their lines.

```plantuml
@startuml
!theme mars
Client -> Service : Request
Service --> Client : Response
@enduml
```

## C4 architecture diagrams

Fuxian renders [C4 Model](https://c4model.com/) diagrams in a regular `plantuml` block when the configured server supports [C4-PlantUML](https://github.com/plantuml-stdlib/C4-PlantUML) through the [PlantUML standard library](https://plantuml.com/stdlib). For a system context diagram, use `!include <C4/C4_Context>` after `@startuml`. If the include fails, check the library on that server.
