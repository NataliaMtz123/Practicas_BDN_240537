# Mutaciones

## Estado

Las mutaciones no están publicadas. El esquema se construye así:

```js
const schema = new GraphQLSchema({
  query: QueryType
});
```

Por ello, el endpoint GraphQL solo acepta consultas de lectura.

## Mutaciones definidas en el código

| Mutación | Propósito |
|---|---|
| `crearProductoPrueba` | Crear un producto en la colección de pruebas |
| `actualizarProductoPrueba` | Actualizar un producto de prueba |
| `eliminarProductoPrueba` | Eliminar un producto de prueba |

Estas mutaciones permanecen en `src/server.js` como referencia histórica, pero no son accesibles desde el esquema público.

## Motivo

- Evitar escrituras no autorizadas en la base de datos.
- Mantener la API pública en modo de solo lectura.
- Conservar el código histórico sin ampliar la superficie de ataque.

## Evidencias

Las capturas históricas del CRUD se encuentran en [`evidencias.md`](./evidencias.md). Deben presentarse como evidencia de una etapa anterior, no del estado actual.
