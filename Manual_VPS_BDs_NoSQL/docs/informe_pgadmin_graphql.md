# Informe técnico: pgAdmin 4 y GraphQL bajo xicode.site

> **Informe de una etapa anterior.** Sus observaciones sobre `mutationType: null` son históricas. El estado vigente de producción y las pruebas de mutaciones están en [auditoria/AUDITORIA_FINAL.md](../auditoria/AUDITORIA_FINAL.md) y [graphql/consultas.md](../graphql/consultas.md).

Fecha de ejecución: 2026-12-03 (UTC)
Servidor: `148.113.247.81` (`vps-242973b7`, Ubuntu Server 24.04.5 LTS)
Dominio: `xicode.site`

---

## 1. Resumen ejecutivo

Se corrigió y verificó el despliegue de dos servicios bajo el dominio `xicode.site`:

- **pgAdmin 4** en `https://xicode.site/pgadmin/browser/`: estaba en *modo escritorio* (`PGADMIN_CONFIG_SERVER_MODE=False`), por lo que no mostraba el formulario de inicio de sesión. Se cambió a **modo servidor**, se recreó únicamente el contenedor de pgAdmin conservando su volumen, y se crearon/verificaron las dos cuentas administradoras solicitadas.
- **GraphQL** en `https://xicode.site/graphql`: el backend existente (`express` + `graphql-http` + MongoDB) se conservó intacto. El *landing page* propio con GraphiQL se sustituyó por el **Apollo Sandbox embebido oficial**, con el endpoint configurado automáticamente.

Además se reforzó mínimamente la configuración de Nginx (`X-Forwarded-Host`), se validó HTTPS y se comprobó que el resto de servicios (MongoDB, Mongo Express, PostgreSQL y otros proyectos del VPS) siguen operativos.

**Resultado:** ambos servicios funcionan en producción, con HTTPS, políticas `restart: unless-stopped`, almacenamiento persistente y sin afectar datos existentes.

---

## 2. Objetivo de la configuración

1. Mostrar la pantalla **nativa** de inicio de sesión de pgAdmin 4 al entrar sin sesión.
2. Mantener el prefijo `/pgadmin/` en todas las rutas, redirecciones, cookies y recursos estáticos.
3. Crear dos cuentas administradoras internas de pgAdmin:
   - `marco.ramirez@xicode.com`
   - `xicode.equipo@xicode.com`
   (las contraseñas son iniciales y no se documentan aquí).
4. Servir **Apollo Sandbox** en `/graphql` sin reemplazar el backend GraphQL ni sus conexiones a MongoDB.
5. Garantizar disponibilidad permanente en el VPS (sin depender de la PC ni de túneles).
6. Preservar bases de datos, volúmenes, redes y demás proyectos.

---

## 3. Diagnóstico inicial

### 3.1. Estado encontrado

| Elemento | Hallazgo |
|---|---|
| Proxy inverso | **Nginx 1.24.0**, sitio `xicode-nosql` (`/etc/nginx/sites-available/xicode-nosql`) |
| pgAdmin | `dpage/pgadmin4:9` (v9.19), contenedor `natalia-nosql-pgadmin-1`, en `127.0.0.1:5050->80` |
| Modo pgAdmin | `PGADMIN_CONFIG_SERVER_MODE=False` (modo escritorio, sin login) |
| GraphQL | `express` + `graphql-http`, `GET /graphql` devolvía una página GraphiQL propia |
| PostgreSQL | `postgres:16-alpine`, `natalia-nosql-postgres-1`, `127.0.0.1:5432` |
| MongoDB | `mongo:7.0`, `natalia-nosql-mongodb-1`, `127.0.0.1:27017` |
| Mongo Express | `mongo-express:1.0.2`, `127.0.0.1:8081`, publicado en `/express/` |
| Proyecto real | `/home/natalia.martinez/Manual_VPS_BDs_NoSQL` (propiedad de `natalia.martinez`, acceso vía `sudo`) |
| Backups previos | `/home/ubuntu/backups_nosql_20261203_035119` |
| Certificado | Let's Encrypt `CN=xicode.site`, SAN `DNS:xicode.site`, válido 2026-12-03 → 2027-03-03 |
| DNS | `xicode.site A 148.113.247.81` |

### 3.2. Causas de los problemas

1. **pgAdmin no mostraba login** porque corría en modo escritorio (`SERVER_MODE=False`), que autentica automáticamente y entra directo al navegador de bases de datos.
2. **GraphQL mostraba GraphiQL**, no Apollo Sandbox, porque el HTML estaba embebido manualmente en `server.js`.
3. La importación de `servers.json` en cada arranque fallaba con un aviso porque `PGADMIN_REPLACE_SERVERS_ON_STARTUP=True` y el `PGADMIN_DEFAULT_EMAIL` configurado (`admin240537@xicode.site`) no existía como usuario interno.
4. La fila del servidor PostgreSQL conservaba un `PasswordExecCommand` de una configuración anterior (no se ejecuta en modo servidor, pero generaba un aviso y contenía un valor sensible).

---

## 4. Arquitectura encontrada

```
Internet
   │  HTTPS 443 / HTTP 80
   ▼
Nginx 1.24.0  (sitio xicode-nosql, server_name xicode.site)
   ├── /                → portal estático /var/www/xicode-nosql
   ├── /express/        → 127.0.0.1:8081  (Mongo Express)
   ├── /pgadmin/        → 127.0.0.1:5050  (pgAdmin, X-Script-Name /pgadmin)
   ├── /graphql         → 127.0.0.1:4000  (GraphQL)
   └── /health          → 127.0.0.1:4000  (healthcheck)
        │
        ▼
Docker Compose project "natalia-nosql" (red bridge nosql_net)
   ├── mongodb        mongo:7.0            127.0.0.1:27017
   ├── mongo-express  mongo-express:1.0.2  127.0.0.1:8081
   ├── graphql        build ./graphql      127.0.0.1:4000
   ├── postgres       postgres:16-alpine   127.0.0.1:5432
   └── pgadmin        dpage/pgadmin4:9     127.0.0.1:5050
        │
        ▼
Volúmenes nombrados: natalia-nosql_mongodb_data, natalia-nosql_postgres_data, natalia-nosql_pgadmin_data
```

---

## 5. Servicios identificados

| Servicio | Contenedor | Imagen | Puerto host |
|---|---|---|---|
| MongoDB | `natalia-nosql-mongodb-1` | `mongo:7.0` | `127.0.0.1:27017` |
| Mongo Express | `natalia-nosql-mongo-express-1` | `mongo-express:1.0.2` | `127.0.0.1:8081` |
| GraphQL | `natalia-nosql-graphql-1` | `natalia-nosql-graphql` (node:22-alpine) | `127.0.0.1:4000` |
| PostgreSQL | `natalia-nosql-postgres-1` | `postgres:16-alpine` | `127.0.0.1:5432` |
| pgAdmin | `natalia-nosql-pgadmin-1` | `dpage/pgadmin4:9` | `127.0.0.1:5050` |

No se modificaron contenedores de otros proyectos (`midas`, `el-club-de-la-trivia`, `dbnube-*`, `mysql_240463`, `pgadmin_240463`, etc.).

---

## 6. Versiones instaladas

| Componente | Versión |
|---|---|
| Ubuntu Server | 24.04.5 LTS |
| Docker Engine | 29.9.1 |
| Docker Compose | v5.6.0 |
| Nginx | 1.24.0 |
| pgAdmin 4 | 9.19 (imagen `dpage/pgadmin4:9`) |
| PostgreSQL | 16-alpine |
| MongoDB | 7.0 |
| Mongo Express | 1.0.2 |
| Node.js (contenedor GraphQL) | v22.23.5 |
| express | 4.22.3 |
| graphql | 16.15.0 |
| graphql-http | 1.23.1 |
| mongodb (driver) | 6.22.0 |
| Certificado | Let's Encrypt (YE2), `CN=xicode.site` |

> Nota: `package.json` declara rangos (`^4.21.2`, `^16.10.0`, etc.); las versiones anteriores son las realmente instaladas en la imagen reconstruida.

---

## 7. Archivos modificados

### En el VPS

| Archivo | Cambio |
|---|---|
| `/home/natalia.martinez/Manual_VPS_BDs_NoSQL/docker-compose.yml` | `PGADMIN_CONFIG_SERVER_MODE: "True"`; `PGADMIN_REPLACE_SERVERS_ON_STARTUP: "False"` |
| `/home/natalia.martinez/Manual_VPS_BDs_NoSQL/graphql/src/server.js` | Landing page GraphiQL → Apollo Sandbox embebido; negociación GET vs POST |
| `/etc/nginx/sites-available/xicode-nosql` | Añadido `proxy_set_header X-Forwarded-Host $host;` en los `location` proxificados |
| Base interna de pgAdmin (`/var/lib/pgadmin/pgadmin4.db`, volumen `natalia-nosql_pgadmin_data`) | Cuentas administradoras y servidores cargados mediante CLI oficial `setup.py` |

### En el proyecto local

| Archivo | Cambio |
|---|---|
| `docker-compose.yml` | Sincronizado con el despliegue final (modo servidor, `servers.json`, secretos de Mongo Express, `ME_CONFIG_SITE_BASEURL=/express/`) |
| `graphql/src/server.js` | Apollo Sandbox |
| `servers.json` | Nuevo archivo saneado (sin contraseñas ni `PasswordExecCommand`) |
| `.env.example` | Nuevas variables `MONGO_EXPRESS_COOKIE_SECRET` y `MONGO_EXPRESS_SESSION_SECRET`; nota de modo servidor |

### Respaldos creados antes de los cambios

Directorio: **`/home/ubuntu/backups_fix_20261203_044935/`**

- `docker-compose.yml`
- `server.js`
- `servers.json`
- `nginx-xicode-nosql`
- `pgadmin4.db` (copia de la base interna)
- `pgadmin_data_volume.tgz` (respaldo del volumen completo)
- `docker_ps_before.txt`, `docker_images_before.txt`, `docker_volumes.txt`, `docker_networks.txt`, `ports_before.txt`, `nginx_t_before.txt`

---

## 8. Configuración final de pgAdmin

```yaml
  pgadmin:
    image: dpage/pgadmin4:9
    restart: unless-stopped
    depends_on:
      - postgres
    environment:
      PGADMIN_DEFAULT_EMAIL: ${PGADMIN_DEFAULT_EMAIL}
      PGADMIN_DEFAULT_PASSWORD: ${PGADMIN_DEFAULT_PASSWORD}
      PGADMIN_CONFIG_SERVER_MODE: "True"
      PGADMIN_REPLACE_SERVERS_ON_STARTUP: "False"
    volumes:
      - pgadmin_data:/var/lib/pgadmin
      - ./servers.json:/pgadmin4/servers.json:ro
    networks:
      - nosql_net
    ports:
      - "127.0.0.1:5050:80"
```

- La interfaz se sirve en modo servidor; el formulario nativo aparece al no existir sesión.
- El prefijo `/pgadmin/` se conserva mediante `X-Script-Name /pgadmin` en Nginx.
- Persistencia: volumen nombrado `natalia-nosql_pgadmin_data` (no se eliminó ni reemplazó).
- Se verificó la persistencia recreando el contenedor (`--force-recreate`): usuarios y servidores se conservaron.

### Diferencia visual a documentar

La versión instalada (pgAdmin 4 v9.19) usa su interfaz nativa React. Por defecto el idioma puede aparecer en **inglés** ("Login", "Email Address", "Password"); el selector de idioma de la propia herramienta permite cambiarlo. No se creó ninguna página HTML que imite la apariencia: se usa el formulario original de pgAdmin.

---

## 9. Configuración final de GraphQL

El backend no se sustituyó. Sigue siendo:

- `express` + `graphql-http` (`createHandler`) sobre el esquema existente.
- Conexión a MongoDB mediante `MONGO_URI` y base `db_test`.
- Se conservan queries, resolvers, proyecciones y validaciones.

`GET /graphql` (sin `?query=`) devuelve la página de **Apollo Sandbox embebido oficial**:

```html
<script src="https://embeddable-sandbox.cdn.apollographql.com/_latest/embeddable-sandbox.umd.production.min.js"></script>
<script>
  new window.EmbeddedSandbox({
    target: "#sandbox",
    initialEndpoint: window.location.origin + "/graphql",
    endpointIsEditable: false,
    hideCookieToggle: true,
    initialState: { document: "{ mensaje }" }
  });
</script>
```

- El endpoint se configura automáticamente a `https://xicode.site/graphql`.
- `POST /graphql` (JSON) y `GET /graphql?query=...` siguen siendo atendidos por `graphql-http`, por lo que la API mantiene compatibilidad con Postman, clientes y apps.
- La introspección está habilitada (necesaria para la documentación del Sandbox).
- No se añadieron ni inventaron tipos, campos o resolvers.
- `mutationType` es `null` porque el esquema expuesto solo registra `query: QueryType` (la `MutationType` existe en el código pero no estaba enlazada antes de este trabajo; no se alteró esa decisión).

---

## 10. Configuración del proxy inverso

Archivo: `/etc/nginx/sites-available/xicode-nosql` (enlazado en `sites-enabled`).

Fragmentos relevantes:

```nginx
location = /pgadmin {
    return 301 /pgadmin/;
}

location /pgadmin/ {
    proxy_pass http://127.0.0.1:5050/;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Script-Name /pgadmin;
    proxy_set_header X-Scheme $scheme;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_buffering off;
    proxy_read_timeout 90;
}

location = /graphql {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-Forwarded-Host $host;
}
```

Validación:

```
nginx: the configuration file /etc/nginx/nginx.conf syntax is ok
nginx: configuration file /etc/nginx/nginx.conf test is successful
```

Se conserva el aviso preexistente `protocol options redefined for [::]:443` (no bloqueante, no afecta el funcionamiento).

---

## 11. Cuentas administradoras creadas o actualizadas (sin contraseñas)

| Correo | Origen | Rol | Estado |
|---|---|---|---|
| `marco.ramirez@xicode.com` | interno pgAdmin | Administrator | Activa |
| `xicode.equipo@xicode.com` | interno pgAdmin | Administrator | Activa |

- Creadas con `setup.py add-user ... --admin` (mecanismo oficial de pgAdmin).
- No son usuarios/superusuarios de PostgreSQL.
- No se eliminó ni modificó la cuenta previa `pgadmin4@pgadmin.org`.
- Verificación en base interna: 3 usuarios, los dos nuevos con rol `Administrator` y `active=1`.
- **Recomendación de seguridad:** las contraseñas iniciales son débiles. Deben rotarse con `setup.py update-user <email> --password <nueva>` antes de un uso prolongado o exposición pública sin restricciones.

---

## 12. Comandos ejecutados (sin secretos)

```bash
# Diagnóstico
docker ps -a
docker volume ls
docker network ls
sudo ss -tlnp
sudo nginx -t
getent hosts xicode.site

# Respaldo
docker cp natalia-nosql-pgadmin-1:/var/lib/pgadmin/pgadmin4.db <backup>/
docker run --rm --entrypoint tar -v natalia-nosql_pgadmin_data:/data -v <backup>:/backup postgres:16-alpine czf /backup/pgadmin_data_volume.tgz -C /data .

# pgAdmin: modo servidor
sudo sed -i 's/PGADMIN_CONFIG_SERVER_MODE: "False"/PGADMIN_CONFIG_SERVER_MODE: "True"/' docker-compose.yml
sudo docker compose --project-directory /home/natalia.martinez/Manual_VPS_BDs_NoSQL up -d --no-deps --force-recreate pgadmin

# Cuentas administradoras
docker exec natalia-nosql-pgadmin-1 /venv/bin/python /pgadmin4/setup.py add-user <email> <password> --admin

# Servidores saneados para cada administrador
docker cp servers_nosecret.json natalia-nosql-pgadmin-1:/tmp/
docker exec natalia-nosql-pgadmin-1 /venv/bin/python /pgadmin4/setup.py load-servers /tmp/servers_nosecret.json --user <email>
docker exec natalia-nosql-pgadmin-1 /venv/bin/python /pgadmin4/setup.py load-servers /tmp/servers_nosecret.json --user pgadmin4@pgadmin.org --replace

# GraphQL: reconstruir solo el servicio
sudo docker compose --project-directory /home/natalia.martinez/Manual_VPS_BDs_NoSQL up -d --no-deps --build graphql

# Nginx
sudo python3 - <archivo>   # añadió X-Forwarded-Host
sudo nginx -t && sudo systemctl reload nginx

# Pruebas HTTP
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' https://xicode.site/pgadmin/browser/
curl -sS -X POST -H 'Content-Type: application/json' --data '{"query":"{ mensaje }"}' https://xicode.site/graphql
```

---

## 13. Pruebas realizadas

### pgAdmin

- Acceso sin sesión a `/pgadmin/browser/`.
- Carga de `/pgadmin/login` y de recursos estáticos.
- Login con cada cuenta (formulario nativo + CSRF).
- Rechazo de contraseña incorrecta.
- Cierre de sesión.
- Persistencia tras `--force-recreate`.
- Presencia de servidores para ambas cuentas.

### GraphQL

- `GET /graphql` devuelve HTML de Apollo Sandbox.
- `POST /graphql` con `{ mensaje }`.
- Consulta real contra MongoDB: `{ activeReviews(limit: 1) { product_id rating revision } }`.
- Introspección (`__schema`, `queryType`, `mutationType`).
- Negociación `GET ?query=...` → JSON.
- Disponibilidad del CDN de Apollo Sandbox.

### Infraestructura

- Contenedores y políticas de reinicio.
- Volúmenes persistentes.
- Nginx (`nginx -t` + reload).
- Certificado HTTPS y redirección HTTP→HTTPS.
- Mongo Express operativo; Basic Auth aplicado en Nginx (401 sin credenciales, 200 con usuario válido).
- Otros proyectos intactos.

---

## 14. Resultados obtenidos

| Prueba | Resultado |
|---|---|
| `GET /pgadmin/browser/` sin sesión | `302` → `https://xicode.site/pgadmin/login?next=/pgadmin/browser/`, luego `200` (1 redirección, sin bucle) |
| Login `marco.ramirez` | `302` → `/pgadmin/browser/`; navegador `200` |
| Login `xicode.equipo` | `302` → `/pgadmin/browser/`; navegador `200` |
| Contraseña incorrecta | vuelve a `/pgadmin/login`; navegador sigue sin sesión |
| Logout | `302`; navegador vuelve a exigir login |
| `style.css` | `200`, 360 214 bytes |
| `vendor.react.js` | `200`, 562 167 bytes |
| `favicon.ico` | `200` final, 78 998 bytes |
| Persistencia pgAdmin | 3 usuarios conservados tras recrear el contenedor |
| `GET /graphql` | `200`, `text/html`, embed Apollo presente, endpoint automático |
| `POST { mensaje }` | `200`, `{"data":{"mensaje":"API GraphQL funcionando correctamente"}}` |
| Consulta real MongoDB | `200`, `{"data":{"activeReviews":[{"product_id":2,"rating":3,"revision":2}]}}` |
| CDN Apollo Sandbox | `200`, `text/javascript`, 73 310 bytes |
| Mongo Express `/express/db/db_test/` sin credenciales | `401` (Basic Auth de Nginx) |
| Mongo Express con `natalia.carrasco` | `200`, interfaz con `db_test` |
| Mongo Express con `marco.ramirez` | `200`, interfaz con `db_test` |
| Mongo Express con contraseña incorrecta | `401` |
| Políticas de reinicio | `unless-stopped` en los 5 servicios |
| Docker / Nginx al arranque | `enabled` y `active` |
| Certificado | Válido, `CN=xicode.site`, SAN correcto |

---

## 15. Errores encontrados

1. **pgAdmin sin login** por `SERVER_MODE=False`.
2. **Aviso de importación de servidores**: `PGADMIN_REPLACE_SERVERS_ON_STARTUP=True` con un `PGADMIN_DEFAULT_EMAIL` inexistente (`admin240537@xicode.site`).
3. **`PasswordExecCommand` residual** en la fila del servidor PostgreSQL (valor sensible no ejecutado en modo servidor).
4. **502 transitorio** al recrear pgAdmin: gunicorn tarda ~20 s en quedar listo; no es un fallo permanente.
5. **Intento de login por JSON** en `/pgadmin/authenticate/login`: el endpoint espera `application/x-www-form-urlencoded`.
6. **Aviso de Nginx** preexistente `protocol options redefined for [::]:443` (no bloqueante).

---

## 16. Soluciones aplicadas

1. `PGADMIN_CONFIG_SERVER_MODE: "True"` + recreación controlada solo de `pgadmin`.
2. `PGADMIN_REPLACE_SERVERS_ON_STARTUP: "False"` para no reimportar en cada arranque.
3. Sustitución del servidor del usuario heredado por una definición saneada mediante `setup.py load-servers --replace`, eliminando el `PasswordExecCommand`. También se cargó el servidor para ambos administradores con un JSON sin secretos.
4. Verificación tras esperar el arranque completo de gunicorn antes de probar HTTP.
5. Pruebas de login con `application/x-www-form-urlencoded` + token CSRF extraído de la página.
6. Se conservó el aviso de Nginx documentándolo como no bloqueante.

---

## 17. Configuración de persistencia

- **pgAdmin**: volumen nombrado `natalia-nosql_pgadmin_data` montado en `/var/lib/pgadmin`. Contiene `pgadmin4.db`, sesiones y almacenamiento. Verificado recreando el contenedor: los 3 usuarios y los 3 registros de servidor se mantuvieron.
- **PostgreSQL**: `natalia-nosql_postgres_data` → `/var/lib/postgresql/data`.
- **MongoDB**: `natalia-nosql_mongodb_data` → `/data/db`.
- No se ejecutó `docker compose down -v`, `docker volume prune` ni eliminación de volúmenes.
- `restart: unless-stopped` en todos los servicios del proyecto.

---

## 18. Procedimiento de reinicio

```bash
cd /home/natalia.martinez/Manual_VPS_BDs_NoSQL   # o usar --project-directory con sudo
sudo docker compose up -d
sudo nginx -t && sudo systemctl reload nginx
```

Reinicio de un solo servicio sin tocar los demás:

```bash
sudo docker compose --project-directory /home/natalia.martinez/Manual_VPS_BDs_NoSQL \
  up -d --no-deps --force-recreate pgadmin
sudo docker compose --project-directory /home/natalia.martinez/Manual_VPS_BDs_NoSQL \
  up -d --no-deps --build graphql
```

Comprobación:

```bash
docker ps --filter name=natalia-nosql
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' https://xicode.site/pgadmin/browser/
curl -sS -X POST -H 'Content-Type: application/json' --data '{"query":"{ mensaje }"}' https://xicode.site/graphql
```

---

## 19. Procedimiento de recuperación (rollback)

1. Detener solo el servicio afectado (nunca `down -v`):
   ```bash
   sudo docker compose --project-directory /home/natalia.martinez/Manual_VPS_BDs_NoSQL stop pgadmin
   ```
2. Restaurar archivos desde `/home/ubuntu/backups_fix_20261203_044935/`:
   ```bash
   sudo cp docker-compose.yml /home/natalia.martinez/Manual_VPS_BDs_NoSQL/docker-compose.yml
   sudo cp server.js /home/natalia.martinez/Manual_VPS_BDs_NoSQL/graphql/src/server.js
   sudo cp nginx-xicode-nosql /etc/nginx/sites-available/xicode-nosql
   ```
3. Si hiciera falta restaurar la base interna de pgAdmin:
   ```bash
   docker run --rm -v natalia-nosql_pgadmin_data:/data -v <backup>:/backup \
     --entrypoint tar postgres:16-alpine xzf /backup/pgadmin_data_volume.tgz -C /data
   ```
4. Recrear el servicio y recargar Nginx:
   ```bash
   sudo docker compose --project-directory /home/natalia.martinez/Manual_VPS_BDs_NoSQL up -d --no-deps --force-recreate pgadmin
   sudo nginx -t && sudo systemctl reload nginx
   ```

---

## 20. URLs definitivas

| Servicio | URL |
|---|---|
| pgAdmin 4 | `https://xicode.site/pgadmin/browser/` |
| Login pgAdmin | `https://xicode.site/pgadmin/login` |
| GraphQL / Apollo Sandbox | `https://xicode.site/graphql` |
| Health GraphQL | `https://xicode.site/health` |
| Mongo Express | `https://xicode.site/express/db/db_test/` |
| Portal | `https://xicode.site/` |

---

## Actualización: autenticación web de Mongo Express

Con posterioridad a las pruebas anteriores se añadió control de acceso por
usuario a `https://xicode.site/express/db/db_test/`:

- **Causa:** Mongo Express 1.0.2 solo admite un usuario de Basic Auth
  (`ME_CONFIG_BASICAUTH_USERNAME` / `ME_CONFIG_BASICAUTH_PASSWORD`), por lo que no
  es posible definir dos cuentas dentro del contenedor.
- **Solución:** Basic Auth en Nginx con `/etc/nginx/htpasswd-xicode-nosql`
  (usuarios `natalia.carrasco` y `marco.ramirez`; hashes APR1; permisos `640`
  `root:www-data`). Se añadió `auth_basic` al `location /express/`, se eliminó el
  `Authorization` hacia el upstream y se agregó el redirect `/express` →
  `/express/`.
- **Contenedor:** se retiraron `ME_CONFIG_BASICAUTH_ENABLED`,
  `ME_CONFIG_BASICAUTH_USERNAME` y `ME_CONFIG_BASICAUTH_PASSWORD`; se estableció
  `ME_CONFIG_BASICAUTH: "false"` para evitar un segundo inicio de sesión. El
  puerto sigue publicado solo en `127.0.0.1:8081`.
- **Backup:** `/home/ubuntu/backups_express_auth_20261203_051833/`
  (`docker-compose.yml` y `nginx-xicode-nosql` previos).

Resultados verificados:

| Prueba | Resultado |
|---|---|
| Sin credenciales | `401`, `WWW-Authenticate: Basic realm="Acceso restringido"` |
| `natalia.carrasco` | `200`, interfaz de `db_test` (15 931 bytes) |
| `marco.ramirez` | `200`, interfaz de `db_test` (15 931 bytes) |
| Contraseña incorrecta | `401` |
| `/express` sin barra final | `301` → `/express/` |
| Acceso directo loopback `127.0.0.1:8081` | `200` (sin login propio; no expuesto a Internet) |
| GraphQL / pgAdmin / portal | sin regresiones |

Nota: ambos perfiles acceden a la misma interfaz de solo lectura; Mongo Express
no implementa roles internos por usuario.

---

## Notas finales y pendientes manuales

- Las comprobaciones visuales (apariencia exacta, interacción con el editor de Apollo Sandbox, capturas) deben realizarse desde un navegador; desde terminal solo se validaron HTTP, HTML, cabeceras y ejecución de operaciones.
- Recomendado: rotar las contraseñas iniciales de las dos cuentas de pgAdmin y valorar restringir el acceso por IP o Basic Auth adicional si el entorno lo requiere.
- `servers.json` en el VPS ya no contiene `PasswordExecCommand`. La copia local también está saneada.
