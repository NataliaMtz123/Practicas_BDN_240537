# Inicialización de MongoDB

Este directorio contiene el equivalente MongoDB de un `init.sql`: [`01-init.js`](./01-init.js).

## Alcance del script

El script:

- Cambia a la base `db_test`.
- Crea las colecciones `user_addresses`, `product_reviews` y `sending_tracking` si no existen.
- Crea los índices verificados.
- No crea las vistas.
- No define los validadores JSON Schema.
- No crea usuarios ni contraseñas.

## Uso

El script no está montado automáticamente en `docker-compose.yml` para no alterar la configuración sincronizada con el VPS. Puede ejecutarse manualmente en un entorno autorizado:

```bash
mongosh "mongodb://usuario:contraseña@127.0.0.1:27017/db_test?authSource=admin" mongodb/init/01-init.js
```

Sustituir las credenciales por variables o un archivo seguro. No escribirlas en el repositorio.

## Limitaciones

Las vistas y los validadores deben recuperarse desde el respaldo o desde las definiciones oficiales del entorno de producción. No se inventan en este script.
