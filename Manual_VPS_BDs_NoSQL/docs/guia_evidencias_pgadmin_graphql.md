# Guía de evidencias: pgAdmin 4 y GraphQL (xicode.site)

Esta guía indica **dónde entrar** y **qué capturar** para demostrar el funcionamiento. Las capturas deben guardarse en `evidencias/` (por ejemplo `evidencias/pgadmin/` y `evidencias/graphql/`).

> Importante: no incluir contraseñas en las capturas, informes ni nombres de archivo. Si aparece el campo de contraseña, cúbrelo o difumínalo antes de guardar la imagen.

---

## Evidencia 1 — Pantalla original de inicio de sesión de pgAdmin

- **Acción:** abrir una ventana de incógnito y entrar a:
  `https://xicode.site/pgadmin/browser/`
- **Qué debe verse:** redirección a `https://xicode.site/pgadmin/login?next=/pgadmin/browser/` y el formulario nativo de pgAdmin sobre fondo azul, con logotipo, campos de correo/contraseña, selector de idioma y botón de acceso.
- **Qué demuestra:** que pgAdmin está en modo servidor y exige autenticación; que las rutas conservan el prefijo `/pgadmin/`.
- **Nota:** en v9.19 la interfaz puede aparecer en inglés; es la interfaz nativa, no una imitación.

## Evidencia 2 — Inicio de sesión con la cuenta del docente

- **Acción:** iniciar sesión con `marco.ramirez@xicode.com` (no mostrar la contraseña).
- **Qué debe verse:** entrada al navegador de bases de datos de pgAdmin (`/pgadmin/browser/`) con el árbol de objetos.
- **Qué demuestra:** credenciales válidas y sesión correcta.
- **URL tras login:** `https://xicode.site/pgadmin/browser/`

## Evidencia 3 — Inicio de sesión con la cuenta del equipo

- **Acción:** cerrar sesión e iniciar con `xicode.equipo@xicode.com`.
- **Qué debe verse:** panel principal de pgAdmin con la sesión de esta cuenta.
- **Qué demuestra:** la segunda cuenta administradora funciona.

## Evidencia 4 — Panel principal de pgAdmin

- **Acción:** con una sesión iniciada, capturar la pantalla completa del navegador.
- **Qué debe verse:** barra superior, menú, árbol de servidores y área central.
- **Qué demuestra:** interfaz operativa, no pantalla en blanco ni carga infinita.

## Evidencia 5 — Privilegios administrativos de ambas cuentas

- **Acción:** en pgAdmin, abrir el menú de usuario o `File → Users` / sección de gestión de usuarios, o alternativamente ejecutar en el VPS:
  ```bash
  docker exec -u pgadmin natalia-nosql-pgadmin-1 python3 -c "import sqlite3; c=sqlite3.connect('/var/lib/pgadmin/pgadmin4.db'); [print(r) for r in c.execute('select u.email,u.active,r.name from user u join roles_users ru on ru.user_id=u.id join role r on r.id=ru.role_id order by u.id')]"
  ```
- **Qué debe verse:** `marco.ramirez@xicode.com` y `xicode.equipo@xicode.com` con rol `Administrator` y activos.
- **Qué demuestra:** ambas cuentas tienen privilegios administrativos en pgAdmin (no son usuarios de PostgreSQL).

## Evidencia 6 — Interfaz interactiva de Apollo Sandbox

- **Acción:** abrir `https://xicode.site/graphql` en una pestaña normal.
- **Qué debe verse:** Apollo Sandbox (barra superior, panel lateral, documentación, editor central y panel de respuesta). El endpoint debe mostrarse como `https://xicode.site/graphql` sin escribirlo manualmente.
- **Qué demuestra:** el landing page oficial de Apollo Sandbox está activo y el endpoint está preconfigurado.

## Evidencia 7 — Documentación del esquema GraphQL

- **Acción:** en Apollo Sandbox, abrir el panel **Documentation** (icono de libro / sección Schema-Docs).
- **Qué debe verse:** en **Root → Query**, exactamente `allReviews`, `reviewsByProduct`, `reviewsPaginated` y `userAddresses`. Captura también el indicador de conexión.
- **Qué demuestra:** la documentación se genera desde el esquema real (introspección), no datos inventados.

## Evidencia 8 — Tipos y campos disponibles

- **Acción:** expandir `reviewsPaginated` y después `ReviewPage`.
- **Qué debe verse:** los argumentos `page` y `limit`, el resultado `ReviewPage` y el campo `items` de tipo lista de `Review`.
- **Qué demuestra:** el esquema real del proyecto es visible y explorable.

## Evidencia 9 — Editor de consultas

- **Acción:** escribir en el editor central:
  ```graphql
  query ExampleQuery {
    allReviews { product_id rating }
  }
  ```
- **Qué debe verse:** resaltado de sintaxis, numeración de líneas y botón de ejecución.
- **Qué demuestra:** el editor operativo y conectado al endpoint.

## Evidencia 10 — Ejecución de una consulta real

- **Acción:** ejecutar una consulta de lectura contra MongoDB, por ejemplo:
  ```graphql
  query ReviewsByProduct($productId: Int!) {
    reviewsByProduct(productId: $productId) { product_id rating }
  }
  ```
- **Variables:** `{"productId":1}`. Debe verse una reseña con `product_id: 1` y `rating: 5` con los datos verificados del despliegue.
- **Qué demuestra:** los resolvers y la conexión con MongoDB funcionan; no hay datos simulados.

## Evidencia 11 — Respuesta JSON

- **Acción:** capturar el panel **Response** tras ejecutar la consulta anterior.
- **Qué debe verse:** JSON con `data` y los objetos devueltos; sin errores GraphQL.
- **Qué demuestra:** respuesta JSON real del servidor.

Para demostrar paginación, ejecuta el ejemplo del [catálogo](../graphql/consultas.md) con página 2 y límite 5. Para una prueba de domicilios, agrega el token en **Headers** y solicita solo `kind` y `status`. Oculta el encabezado, las variables que identifiquen a una persona y cualquier domicilio antes de capturar. Puedes registrar por separado la denegación sin token. Los paneles de scripts aparecen según las funciones disponibles en la versión de Sandbox.

Si el editor muestra una operación anterior, abre el sitio en una ventana privada para comprobar el estado inicial. También puedes crear una pestaña de operación nueva o reemplazar su consulta. El historial reciente de Explorer se guarda en el navegador. [Documentación de Apollo Explorer](https://www.apollographql.com/docs/graphos/platform/explorer/additional-features)

## Evidencia 12 — Estado de los contenedores Docker

- **Acción:** ejecutar en el VPS:
  ```bash
  docker ps --format 'table {{.Names}}\t{{.Image}}\t{{.Status}}\t{{.Ports}}'
  ```
- **Qué debe verse:** `natalia-nosql-mongodb-1`, `natalia-nosql-mongo-express-1`, `natalia-nosql-graphql-1`, `natalia-nosql-postgres-1` y `natalia-nosql-pgadmin-1` en estado `Up`.
- **Qué demuestra:** los servicios están corriendo de forma independiente de la PC del alumno.

## Evidencia 13 — Configuración del proxy inverso

- **Acción:** ejecutar:
  ```bash
  sudo nginx -t
  sudo sed -n '1,120p' /etc/nginx/sites-available/xicode-nosql
  ```
- **Qué debe verse:** `syntax is ok` y los bloques `location /pgadmin/` (con `X-Script-Name /pgadmin`) y `location = /graphql` (proxy a `127.0.0.1:4000`).
- **Qué demuestra:** el enrutamiento correcto de ambos servicios bajo `xicode.site`.

## Evidencia 14 — Validación de HTTPS

- **Acción:** abrir candado del navegador en `https://xicode.site/pgadmin/browser/` y/o ejecutar:
  ```bash
  echo | openssl s_client -servername xicode.site -connect 127.0.0.1:443 2>/dev/null | openssl x509 -noout -subject -issuer -dates -ext subjectAltName
  ```
- **Qué debe verse:** candado válido / certificado de Let's Encrypt para `CN=xicode.site` dentro de su periodo de validez.
- **Qué demuestra:** HTTPS operativo y correcto para el dominio.

## Evidencia 15 — Políticas de reinicio

- **Acción:** ejecutar:
  ```bash
  for c in natalia-nosql-mongodb-1 natalia-nosql-mongo-express-1 natalia-nosql-graphql-1 natalia-nosql-postgres-1 natalia-nosql-pgadmin-1; do
    printf '%s -> ' "$c"; docker inspect -f '{{.HostConfig.RestartPolicy.Name}}' "$c";
  done
  systemctl is-enabled docker; systemctl is-enabled nginx
  ```
- **Qué debe verse:** `unless-stopped` para los cinco contenedores y `enabled` para Docker y Nginx.
- **Qué demuestra:** los servicios se recuperan automáticamente tras reinicios del VPS.

---

## Evidencias que requieren navegador (no verificables solo por terminal)

- Aspecto visual exacto del formulario de login de pgAdmin (Evidencias 1–4).
- Render completo de Apollo Sandbox, documentación interactiva y editor (Evidencias 6–11).
- Candado/validez HTTPS mostrado por el navegador (Evidencia 14).

Las comprobaciones HTTP, de cabeceras, de base de datos, de contenedores y de certificado ya fueron ejecutadas por terminal y están documentadas en `docs/informe_pgadmin_graphql.md`.
