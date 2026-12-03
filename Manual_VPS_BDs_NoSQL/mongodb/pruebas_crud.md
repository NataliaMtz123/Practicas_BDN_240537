# Pruebas CRUD

## Estado actual

La API GraphQL publica únicamente consultas de lectura. Las mutaciones `crearProductoPrueba`, `actualizarProductoPrueba` y `eliminarProductoPrueba` están definidas en el código, pero no se registran en el esquema porque este solo incluye `query`.

## Pruebas históricas

Las evidencias históricas del CRUD de productos de prueba se conservan en [`../graphql/evidencias.md`](../graphql/evidencias.md). Esas capturas corresponden a una etapa anterior y no deben presentarse como evidencia del estado actual sin indicarlo.

## Pruebas de lectura

Las consultas de solo lectura se documentan en [`../graphql/consultas.md`](../graphql/consultas.md). Las consultas nuevas aplican límite, proyección y tiempo máximo de ejecución.

## Pruebas de integridad

La comparación de documentos, vistas, índices y validadores se documenta en [`../docs/auditoria.md`](../docs/auditoria.md).

## Pendientes

- Confirmar las definiciones completas de los validadores JSON Schema.
- Ejecutar pruebas CRUD en un entorno autorizado si se habilitan mutaciones.
- No usar datos personales reales en capturas ni ejemplos.
