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
