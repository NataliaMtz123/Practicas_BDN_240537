# Manual VPS - Bases de Datos NoSQL

## Descripción

Proyecto de implementación y administración de una base de datos NoSQL en un VPS con Ubuntu Server 24.04 LTS mediante Docker Compose. Incluye MongoDB 7.0, Mongo Express, una API GraphQL con Node.js y Express, Nginx como proxy inverso y HTTPS con Let's Encrypt.

## Tecnologías

- Ubuntu Server 24.04 LTS
- Docker y Docker Compose
- MongoDB 7.0.48
- Mongo Express 1.0.2
- Node.js 22
- Express y GraphQL
- Apollo Sandbox (CDN)
- PostgreSQL 16
- pgAdmin 9
- Nginx
- UFW, Let's Encrypt y Certbot
- Git y GitHub

> MongoDB, Mongo Express, GraphQL, PostgreSQL y pgAdmin están desplegados en el VPS bajo `xicode.site` mediante Nginx y HTTPS. pgAdmin se publica en modo servidor con su pantalla nativa de inicio de sesión.

## Servicios publicados

| Servicio | URL |
|---|---|
| Portal | https://xicode.site/ |
| Mongo Express | https://xicode.site/express/db/db_test/ |
| GraphQL / Apollo Sandbox | https://xicode.site/graphql |
| GraphQL Health | https://xicode.site/health |
| pgAdmin 4 | https://xicode.site/pgadmin/browser/ |
| MongoDB (interno) | `127.0.0.1:27017` |
| PostgreSQL (interno) | `127.0.0.1:5432` |

Los puertos directos de los contenedores están publicados únicamente en `127.0.0.1`; todo el acceso público pasa por Nginx con HTTPS. El tráfico HTTP redirige a HTTPS. pgAdmin se publica con prefijo `/pgadmin/` y modo servidor.

## Acceso web

### Mongo Express

- URL: https://xicode.site/express/db/db_test/
- Autenticación: **Basic Auth en Nginx**, archivo `/etc/nginx/htpasswd-xicode-nosql`.
- Usuarios configurados:

| Usuario | Perfil |
|---|---|
| `natalia.carrasco` | superadmin |
| `marco.ramirez` | admin |

- El contenedor de Mongo Express arranca con `ME_CONFIG_BASICAUTH=false` para evitar un segundo inicio de sesión; el único punto de autenticación es Nginx.
- La interfaz es de solo lectura y usa un usuario de MongoDB de solo lectura, por lo que ambos perfiles comparten la misma capacidad de consulta.
- Las contraseñas no se versionan en el repositorio. Se gestionan en el servidor con `htpasswd` y deben rotarse si estuvieron expuestas.

### pgAdmin

- URL: https://xicode.site/pgadmin/browser/
- Correo/contraseña: cuentas internas de pgAdmin (no son usuarios de PostgreSQL).
- Cuentas administradoras: `marco.ramirez@xicode.com` y `xicode.equipo@xicode.com`.
- Las cuentas se gestionan dentro del contenedor con `setup.py` (`add-user` / `update-user`), no desde `.env`.

## Estructura

```text
Manual_VPS_BDs_NoSQL/
├── README.md
├── docker-compose.yml
├── init.sql
├── ecommerce_postgresql.sql
├── servers.json
├── .env.example
├── .gitignore
├── docs/
│   ├── manual.md
│   ├── auditoria.md
│   ├── guia_capturas.md
│   ├── guia_evidencias_pgadmin_graphql.md
│   ├── informe_pgadmin_graphql.md
│   ├── informe_sustitucion_postgresql.md
│   ├── seguridad.md
│   ├── respaldos.md
│   └── postgresql.md
├── mongodb/
│   ├── README.md
│   ├── usuarios_y_roles.md
│   ├── esquemas.md
│   ├── datos.md
│   ├── indices.md
│   ├── vistas.md
│   ├── pruebas_crud.md
│   └── init/
│       ├── README.md
│       └── 01-init.js
├── graphql/
│   ├── README.md
│   ├── consultas.md
│   ├── mutaciones.md
│   ├── evidencias.md
│   ├── Dockerfile
│   ├── package.json
│   └── src/
│       └── server.js
├── evidencias/
└── Reporte_Unidad2_Equipo.pdf
```

`mongodb/init/01-init.js` inicializa colecciones e índices de MongoDB. `init.sql` inicializa el esquema y los datos de demostración de PostgreSQL y se ejecuta solo al crear el volumen `postgres_data`; su contenido replica `ecommerce_postgresql.sql`, el script usado para sustituir la base `ecommerce`. `servers.json` define el servidor PostgreSQL que pgAdmin carga para las cuentas administradoras (sin credenciales embebidas).

## Despliegue

Crear el archivo `.env` a partir del ejemplo y sustituir los valores ficticios:

```bash
cp .env.example .env
nano .env
```

Revisar `servers.json` si se desea publicar otro servidor PostgreSQL en pgAdmin. El archivo versionado no contiene contraseñas ni `PasswordExecCommand`.

Cargar las cuentas administradoras de pgAdmin (una sola vez; persisten en el volumen):

```bash
docker exec natalia-nosql-pgadmin-1 /venv/bin/python /pgadmin4/setup.py \
  add-user usuario@example.com 'ClaveSegura' --admin
```

Los usuarios web de Mongo Express se crean en el servidor con `htpasswd` y se
referencian desde Nginx:

```bash
sudo apt-get install -y apache2-utils
sudo htpasswd -c /etc/nginx/htpasswd-xicode-nosql usuario1
sudo htpasswd /etc/nginx/htpasswd-xicode-nosql usuario2
sudo chown root:www-data /etc/nginx/htpasswd-xicode-nosql
sudo chmod 640 /etc/nginx/htpasswd-xicode-nosql
```

Si no se desea instalar `apache2-utils`, puede generarse el hash con
`openssl passwd -apr1` y escribirlo en el mismo formato `usuario:hash`.

Levantar los servicios:

```bash
docker compose up -d
```

En el primer arranque, PostgreSQL ejecuta `init.sql` para crear el esquema y cargar los datos de demostración de `ecommerce`. Si el volumen `postgres_data` ya existe, el script no se vuelve a ejecutar; la base desplegada se conserva en dicho volumen.

Consultar el estado:

```bash
docker compose ps
```

Revisar registros:

```bash
docker compose logs -f
```

## Detener los servicios

```bash
docker compose down
```

## Persistencia

Para reiniciar los servicios sin eliminar los volúmenes:

```bash
docker compose down
docker compose up -d
```

No utilizar `docker compose down -v` salvo que se quiera eliminar la base de datos persistida.

## Bases de datos

La base NoSQL auditada es `db_test`:

| Elemento | Cantidad |
|---|---:|
| Colecciones | 3 |
| Documentos | 44 |
| Vistas | 5 |
| Índices | 9 |
| Validadores JSON Schema | 3 |

El detalle está en [`mongodb/README.md`](./mongodb/README.md), [`mongodb/esquemas.md`](./mongodb/esquemas.md) y [`docs/auditoria.md`](./docs/auditoria.md).

### PostgreSQL

La base relacional de práctica se llama `ecommerce` y quedó sustituida por la definida en `ecommerce_postgresql.sql` (mismo contenido que `init.sql` para nuevas inicializaciones). Esquema actual:

| Tabla | Propósito | Registros |
|---|---|---:|
| `tb_users` | Usuarios/vendedores | 10 |
| `tb_products` | Productos | 10 |
| `tb_buyer_orders` | Órdenes de compra | 10 |
| `tb_logs` | Auditoría de operaciones | 3 |

La base anterior (7 tablas) se conserva renombrada como `ecommerce_backup_20261203_055806` y respaldada en el VPS. El procedimiento, la validación y la recuperación están en [`docs/informe_sustitucion_postgresql.md`](./docs/informe_sustitucion_postgresql.md); el detalle y la conexión desde pgAdmin, en [`docs/postgresql.md`](./docs/postgresql.md).

## GraphQL

El [despliegue de cuatro tablas](./auditoria/AUDITORIA_FINAL.md) está activo. PostgreSQL conserva las 33 filas originales. MongoDB mantiene 20 documentos operativos, auditoría automática y el histórico en una base separada. GraphQL consulta el conjunto nuevo.

La [auditoría actual de la integración](./auditoria/AUDITORIA_FINAL.md) registra las tablas ya aplicadas en PostgreSQL y la condición de permisos antes de activar el ETL y cambiar el origen público de GraphQL.

Apollo Sandbox usa el esquema principal de cuatro consultas. Los clientes del esquema anterior pueden enviar el mismo cuerpo a `/graphql?version=1`. El [catálogo](./graphql/consultas.md) incluye los ejemplos y la configuración de permisos de domicilio.

- URL: https://xicode.site/graphql
- Interfaz: **Apollo Sandbox** embebido (CDN oficial), con el endpoint configurado automáticamente.
- Health: https://xicode.site/health

La API expone ocho consultas nuevas de solo lectura y cinco consultas históricas. Las mutaciones están definidas en el código, pero no se publican porque el esquema registra únicamente `query` (`mutationType` es `null`).

- Catálogo: [`graphql/consultas.md`](./graphql/consultas.md)
- Estado de mutaciones: [`graphql/mutaciones.md`](./graphql/mutaciones.md)
- Evidencias: [`graphql/evidencias.md`](./graphql/evidencias.md)

## Seguridad

- El archivo `.env` contiene información sensible y no debe versionarse.
- `.env.example` solo contiene valores ficticios.
- Los respaldos, certificados y archivos temporales se excluyen mediante `.gitignore`.
- La rotación de credenciales expuestas continúa pendiente.
- Mongo Express ya no reutiliza las credenciales raíz: la autenticación web se aplica en Nginx con usuarios dedicados (`.htpasswd` fuera del repositorio) y el contenedor arranca con `ME_CONFIG_BASICAUTH=false`.
- El archivo de usuarios de Nginx debe tener permisos `640` y propiedad `root:www-data`; nunca versionarlo.
- PostgreSQL y pgAdmin usan credenciales independientes; pgAdmin se publica únicamente por HTTPS con su pantalla nativa de login.

Consultar [`docs/seguridad.md`](./docs/seguridad.md).

## pgAdmin

- URL pública: https://xicode.site/pgadmin/browser/
- URL interna: http://127.0.0.1:5050
- Modo: servidor (`PGADMIN_CONFIG_SERVER_MODE=True`), con formulario nativo de login.
- Cuentas administradoras: `marco.ramirez@xicode.com` y `xicode.equipo@xicode.com`.
- Host de PostgreSQL desde pgAdmin: `postgres`
- Base de datos: `ecommerce`
- Puerto: `5432`
- Persistencia: volumen `natalia-nosql_pgadmin_data`.

Las cuentas se gestionan con `setup.py` dentro del contenedor y no con las variables `PGADMIN_DEFAULT_*`, que solo se usan para la cuenta inicial. El detalle está en [`docs/informe_pgadmin_graphql.md`](./docs/informe_pgadmin_graphql.md) y [`docs/postgresql.md`](./docs/postgresql.md).

## Documentación

- [Manual de instalación y configuración](./docs/manual.md)
- [Auditoría de integridad](./docs/auditoria.md)
- [Diccionario y esquemas](./mongodb/esquemas.md)
- [Usuarios y roles](./mongodb/usuarios_y_roles.md)
- [Consultas GraphQL](./graphql/consultas.md)
- [Guía de capturas y evidencias](./docs/guia_capturas.md)
- [Informe técnico pgAdmin y GraphQL](./docs/informe_pgadmin_graphql.md)
- [Informe de sustitución de PostgreSQL](./docs/informe_sustitucion_postgresql.md)
- [Guía de evidencias pgAdmin y GraphQL](./docs/guia_evidencias_pgadmin_graphql.md)
- [Informe de reestructuración de GraphQL](./docs/informe_reestructuracion_graphql.md)
- [Respaldos y recuperación](./docs/respaldos.md)
- [Revisión de seguridad](./docs/seguridad.md)
- [PostgreSQL y pgAdmin](./docs/postgresql.md)

## Limitaciones

- Las definiciones completas de los validadores JSON Schema están pendientes de confirmar.
- Las referencias externas a MySQL y los vínculos con la extensión PostgreSQL no pudieron verificarse.
- Las evidencias históricas no disponibles no deben simularse.
- La rotación de credenciales que hayan estado expuestas sigue pendiente.
- Los perfiles web `superadmin` y `admin` de Mongo Express comparten la misma interfaz de solo lectura; la distinción es de nomenclatura, no de privilegios dentro de la UI.
- Apollo Sandbox se carga desde el CDN oficial de Apollo, por lo que la interfaz requiere acceso a Internet.
- La documentación `docs/manual.md` y `docs/auditoria.md` describen el despliegue anterior (subdominios `sslip.io`, autenticación básica propia de Mongo Express y el esquema PostgreSQL de 7 tablas); el README y los documentos de pgAdmin/GraphQL/PostgreSQL reflejan el estado actual.
