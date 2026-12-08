# Diagramas Archify de Unidad III

| Diagrama | Material | Comprobación |
|---|---|---|
| Arquitectura del VPS | [HTML](arquitectura-u3.html) · [SVG](arquitectura-u3.svg) · [Fuente](arquitectura-u3.json) | [Resultado automatizado](../../evidencias/validacion-u3/arquitectura-u3-validacion.json) |
| Modelo relacional con las 28 tablas | [HTML](modelo-relacional-u3.html) · [SVG](modelo-relacional-u3.svg) · [PNG](../../evidencias/validacion-u3/modelo-relacional-u3.png) · [Fuente](modelo-relacional-u3.json) | [Resultado automatizado](../../evidencias/validacion-u3/modelo-relacional-u3-validacion.json) |

El modelo general dibuja las relaciones adyacentes y conserva cada referencia FK en la fila del campo correspondiente de su fuente. El [diccionario SQL](../diccionarios/Diccionario_SQL.md) detalla las 39 restricciones, incluidas las compuestas y autorreferentes. Los símbolos PK, FK y UK indican participación en la respectiva restricción.

El [conjunto de diagramas temáticos](../../assets/diagramas/) acompaña el análisis de JWT, roles, integración híbrida, simulación y auditoría. Los [esquemas instalados](../schemas/Schemas_NoSQL.md) y la [matriz SQL–NoSQL](../matrices/Matriz_Referencias_SQL_NoSQL.md) documentan las relaciones que cruzan motores.

Para reproducir los artefactos, define `ARCHIFY_HOME` como el directorio de la instalación y ejecuta desde `API/`.

```powershell
node "$env:ARCHIFY_HOME/bin/archify.mjs" finalize architecture docs/archify/arquitectura-u3.json docs/archify/arquitectura-u3.html --repo-root .. --quality showcase
node "$env:ARCHIFY_HOME/bin/archify.mjs" finalize erd docs/archify/modelo-relacional-u3.json docs/archify/modelo-relacional-u3.html --repo-root .. --quality standard
```
