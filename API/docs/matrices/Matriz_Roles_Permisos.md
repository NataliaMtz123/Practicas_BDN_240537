# Matriz de roles y permisos

| Capacidad | not_registered | common | buyer | seller | support | admin | superadmin |
|---|---|---|---|---|---|---|---|
| Catálogo público (GET productos/categorías) | S? | S? | S? | S? | S? | S? | S? |
| Registro/login propio | Registro/login | Login/perfil | Login/perfil | Login/perfil | Login/perfil | Login/perfil | Login/perfil |
| Perfil propio | No | S? (propio) | S? (propio) | S? (propio) | S? (propio) | S? (propio) | S? |
| Domicilios propios | No | Propio | Propio | Propio (si aplica) | Lectura soporte | Admin | Total |
| CRUD usuarios | No | No | No | No | Lectura | S? | S? total |
| CRUD productos/categorías | Lectura pública | Lectura | Lectura | Crear/editar propios | Lectura | S? | S? |
| Carrito/wishlist/pedidos propios | No | Limitado | S? (propio) | Seg?n operación | Lectura | S? | S? |
| Pagos/envíos/cancelaciones/devoluciones/reembolsos | No | No | Propios/según regla | Relacionados | Lectura/soporte | Gestión | Gestión total |
| Auditoría (logs) | No | No | No | No | Lectura | Lectura/Gestión | Total |
| Simulación masiva | No | No | No | No | No | No | S? |
| Operaciones híbridas/reconciliación | No | No | No | No | Lectura | S? | S? |
| GraphQL protegido | Solo público permitido | Seg?n regla | Seg?n regla | Seg?n regla | Lectura | Gestión | Total |

**Notas:** El enforcement real se implementa en `api/src/middlewares/require-role.js` y `ownership.js`; las rutas sensibles usan JWT + RBAC + propiedad. GraphQL falla cerrado para operaciones protegidas cuando no puede revalidar al actor en PostgreSQL.
