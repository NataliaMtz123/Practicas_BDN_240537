# Evidencias de implementación y pruebas de GraphQL

La [guía de Apollo Sandbox](../docs/guia_evidencias_pgadmin_graphql.md) corresponde al despliegue actual. Las consultas de las capturas históricas se sirven en `/graphql?version=1`.

**Proyecto:** Manual VPS — Bases de Datos NoSQL  
**Estudiante:** Ingrid Natalia Martínez Carrasco — Matrícula 240537  
**Fecha de referencia:** 2 de diciembre de 2026

---

## 1. Objetivo

Documentar la implementación y validación de una API GraphQL conectada a MongoDB en un VPS Ubuntu, utilizando contenedores Docker.

---

## 2. Entorno de implementación

- Sistema operativo: Ubuntu 24.04 LTS.
- Base de datos: MongoDB 7.0.48.
- Base de datos utilizada: `db_test`.
- API: Node.js 22, Express y GraphQL.
- Orquestación: Docker Compose.
- Puerto local de GraphQL: 4000.
- Endpoint de consultas: `/graphql`.
- Endpoint de salud: `/health`.
- Proxy inverso: Nginx.
- HTTPS: Let's Encrypt.

---

## 3. Estado actual de la API

La versión actual del código:

- Expone ocho consultas nuevas de solo lectura:
  1. `userAddresses`
  2. `productReviews`
  3. `sendingTracking`
  4. `reviewSummary`
  5. `activeReviews`
  6. `shipmentSummary`
  7. `activeAddresses`
  8. `trackingByOrder`
- Conserva cinco consultas históricas:
  - `mensaje`
  - `productos`
  - `producto`
  - `productosPrueba`
  - `productoPrueba`
- Aplica proyecciones de campos permitidos en las consultas nuevas.
- Aplica `limit` entre 1 y 100 y `maxTimeMS(5000)` en las consultas nuevas.
- **No publica mutaciones**: el esquema solo registra `Query`.

Las capturas CRUD históricas se conservan como evidencia de las pruebas realizadas, no como demostración de que las escrituras públicas estén habilitadas actualmente.

---

## 4. Evidencias históricas de operaciones CRUD

Las siguientes capturas corresponden a pruebas realizadas en la colección independiente `graphql_productos_prueba`. Los archivos pueden no estar disponibles en esta copia local; si existen, deben conservarse sin alteraciones en `evidencias/graphql/`.

### 4.1. CREATE — Crear producto

Se creó un producto de prueba mediante una mutación GraphQL.

```text
evidencias/graphql/42_GraphQL_CRUD_Crear_Producto.png
```

### 4.2. READ — Consultar producto

Se consultó el producto creado para comprobar su registro en MongoDB.

```text
evidencias/graphql/43_GraphQL_CRUD_Consultar_Producto.png
```

### 4.3. UPDATE — Actualizar producto

Se modificaron el precio y las existencias del producto mediante una mutación GraphQL.

```text
evidencias/graphql/44_GraphQL_CRUD_Actualizar_Producto.png
```

### 4.4. Verificación de actualización

Se consultó nuevamente el producto para confirmar que los cambios fueron almacenados.

```text
evidencias/graphql/45_GraphQL_Verificacion_Actualizacion.png
```

### 4.5. DELETE — Eliminar producto

Se eliminó el producto de prueba mediante GraphQL.

```text
evidencias/graphql/46_GraphQL_CRUD_Eliminar_Producto.png
```

### 4.6. Verificación de eliminación

Se comprobó que el producto eliminado ya no podía recuperarse mediante la consulta GraphQL.

```text
evidencias/graphql/47_GraphQL_Verificacion_Eliminacion.png
```

### 4.7. Integridad de datos originales

Se verificó que los productos originales de la colección `tbd_products` permanecieron disponibles y sin modificaciones derivadas de las pruebas CRUD.

```text
evidencias/graphql/48_GraphQL_Verificacion_Datos_Originales.png
```

---

## 5. Evidencias actuales recomendadas

Para documentar la versión actual se recomienda capturar:

| Evidencia | Archivo sugerido | Consulta |
|---|---|---|
| Health | `64_GraphQL_Health.png` | `GET /health` |
| Direcciones | `65_GraphQL_UserAddresses.png` | `userAddresses(limit: 5)` |
| Reseñas | `66_GraphQL_ProductReviews.png` | `productReviews(limit: 5)` |
| Resumen de reseñas | `67_GraphQL_ReviewSummary.png` | `reviewSummary(limit: 10)` |
| Resumen de envíos | `68_GraphQL_ShipmentSummary.png` | `shipmentSummary(limit: 10)` |
| Seguimiento por orden | `69_GraphQL_TrackingByOrder.png` | `trackingByOrder(limit: 10)` |
| Mutación deshabilitada | `70_GraphQL_Mutacion_Deshabilitada.png` | Intento de mutación que debe fallar |
| Mensaje histórico | `71_GraphQL_Mensaje.png` | `mensaje` |

La guía detallada con comandos, resultados esperados y datos que deben ocultarse se encuentra en [guia_capturas.md](../docs/guia_capturas.md).

---

## 6. Validación de evidencias

Cuando las capturas estén disponibles:

1. Verificar que correspondan al entorno real.
2. Comprobar que no contengan contraseñas, tokens ni cadenas de conexión.
3. Ocultar datos personales.
4. Verificar el nombre y la ubicación del archivo.
5. Calcular SHA256 si se requiere demostrar integridad de las copias.
6. No modificar las capturas históricas.

---

## 7. Conclusión

Las pruebas históricas permitieron comprobar el funcionamiento de las operaciones de creación, consulta, actualización y eliminación mediante GraphQL, utilizando MongoDB como sistema de almacenamiento y una colección independiente para conservar los registros originales.

La versión actual restringe la API a consultas de solo lectura, aplica proyecciones y límites, y deshabilita las mutaciones públicas. Las evidencias históricas deben interpretarse en ese contexto.
