# Revisión de seguridad y manejo de credenciales

**Proyecto:** Manual VPS — Bases de Datos NoSQL  
**Rama:** `Manual_VPS_BDs_NoSQL`  
**Fecha de referencia:** 2 de diciembre de 2026

---

## 1. Resumen ejecutivo

Se revisaron los archivos locales del proyecto, los cuatro archivos descargados del VPS y el historial Git dirigido a archivos sensibles.

### Resultado general

- No se detectaron contraseñas reales, tokens, llaves privadas ni cadenas de conexión con credenciales reales en los archivos versionados revisados.
- El archivo `.env.example` contiene únicamente valores ficticios.
- `docker-compose.yml` utiliza referencias a variables de entorno, no credenciales literales.
- No se encontró un archivo `.env` real dentro del repositorio local.
- En el historial Git dirigido se localizó únicamente `.env.example`; no se localizaron `.env` reales, certificados privados, respaldos ni archivos `.htpasswd`.
- La rotación de todas las credenciales expuestas continúa pendiente.

> Esta revisión es dirigida y no sustituye un análisis forense completo ni una auditoría formal de seguridad.

---

## 2. Alcance revisado

### 2.1. Archivos locales

| Archivo | Revisión |
|---|---|
| `README.md` | Sin credenciales reales |
| `.gitignore` | Excluye `.env`, respaldos, certificados y archivos sensibles |
| `.env.example` | Solo valores ficticios |
| `docker-compose.yml` | Variables de entorno, sin credenciales literales |
| `init.sql` | Esquema y datos de demostración; sin credenciales reales ni secretos |
| `ecommerce_postgresql.sql` | Script fuente de la base `ecommerce`; sin credenciales reales |
| `docs/postgresql.md` | Variables ficticias y configuración de referencia |
| `graphql/src/server.js` | Sin credenciales embebidas; usa `MONGO_URI` |
| `graphql/package.json` | Sin secretos |
| `graphql/Dockerfile` | Sin secretos |
| `Reporte_Unidad2_Equipo.pdf` | No modificado; contenido no reproducido |
| Documentación generada | Sin contraseñas ni tokens |

### 2.2. Archivos descargados del VPS

| Archivo | Revisión |
|---|---|
| `server.js` | Sin credenciales embebidas |
| `docker-compose.yml` | Variables de entorno |
| `docs/manual.md` | Sin contraseñas; menciona IP y rutas |
| `graphql/evidencias.md` | Referencias a capturas, sin secretos |

### 2.3. Historial Git

Se realizó una búsqueda dirigida de archivos sensibles en el historial:

- `.env` y variantes.
- Archivos `.pem`, `.key`.
- Archivos `.archive`, `.archive.gz`, `.bson`, `.dump`, `.bak`, `.backup`, `.htpasswd`.

Resultado: se localizó únicamente `.env.example` en los commits `177e561` y `446ee67`, con la ruta `Manual_VPS_BDs_NoSQL/.env.example`. No se localizaron archivos con credenciales reales en el historial revisado.

**No se reescribió el historial Git.** Si en el futuro se detecta un secreto real en el historial, deberá evaluarse una rotación inmediata y, si corresponde, una limpieza coordinada del historial con respaldo previo.

---

## 3. Información sensible identificada

### 3.1. Credenciales y secretos

| Elemento | Estado |
|---|---|
| Contraseñas reales en archivos versionados | No detectadas |
| Tokens en archivos versionados | No detectados |
| Llaves privadas SSH/TLS | No detectadas |
| Certificados privados | No detectados |
| Cadenas de conexión con credenciales reales | No detectadas |
| Archivos `.env` reales versionados | No detectados |
| Archivos `.htpasswd` | No detectados |
| Respaldos de bases de datos | No detectados en el repositorio |

### 3.2. Información potencialmente sensible no secreta

La documentación incluye:

- Dirección IP pública del VPS.
- Nombres de dominio y subdominios.
- Nombres de usuarios de MongoDB.
- Nombres de usuarios web.
- Rutas de respaldos.
- Nombres de contenedores.
- Resultados de auditoría.

Esta información no constituye una credencial, pero puede facilitar reconocimiento. Antes de publicar, se recomienda valorar si se desea mantener visible la IP, los nombres de usuarios y las rutas internas. Si el repositorio será público, puede sustituirse la IP por un marcador y conservar los enlaces en un anexo privado.

### 3.3. Datos personales

- `user_addresses` contiene campos como `recipient_name` y `recipient_phone`, que pueden ser datos personales.
- Los ejemplos de este proyecto son ficticios.
- Las capturas de pantalla deben ocultar nombres, teléfonos, direcciones, correos y cualquier identificador personal.
- No se deben publicar exportaciones de MongoDB con datos reales.

---

## 4. Archivo `.env` y variables de entorno

### 4.1. Estado

- El archivo `.env` real no forma parte del repositorio.
- `.gitignore` excluye `.env` y sus variantes, excepto `.env.example`.
- `.env.example` contiene valores ficticios y comentarios de configuración.

### 4.2. Variables requeridas

- `MONGO_ROOT_USER`
- `MONGO_ROOT_PASSWORD`
- `GRAPHQL_MONGO_USER`
- `GRAPHQL_MONGO_PASSWORD`
- `GRAPHQL_MONGO_URI`
- `MONGO_EXPRESS_READ_URI`
- `POSTGRES_USER`
- `POSTGRES_PASSWORD`
- `POSTGRES_DB`
- `PGADMIN_DEFAULT_EMAIL`
- `PGADMIN_DEFAULT_PASSWORD`

### 4.3. Recomendaciones

1. Generar contraseñas robustas y únicas por servicio.
2. Mantener la autenticación web de Mongo Express en Nginx, con usuarios dedicados y sin reutilizar la contraseña raíz.
3. Codificar correctamente las contraseñas con caracteres especiales en las URI.
4. Restringir permisos del archivo `.env` a `600`.
5. No imprimir el archivo `.env` completo en terminales compartidas.
6. No incluir `.env` en capturas de pantalla.
7. Rotar credenciales después de cualquier exposición.
8. No publicar pgAdmin directamente; usar Nginx con HTTPS y autenticación adicional.
9. Cambiar el correo y la contraseña por defecto de pgAdmin antes de desplegar.

---

## 5. Cobertura de `.gitignore`

El archivo `.gitignore` excluye:

- `.env`, `.env.*`, excepto `.env.example`.
- `node_modules/`.
- `*.archive`, `*.archive.gz`, `*.bson`, `*.dump`.
- `*.bak`, `*.bak.*`, `*.backup`, `*.backup_*`, `*.backup.*`.
- `*.tar`, `*.tar.gz`, `*.tgz`, `*.zip`.
- Exportaciones privadas de MongoDB.
- `postgres_data/`, `pgadmin_data/`.
- `*.pem`, `*.key`, `*.crt`, `*.p12`, `*.pfx`, `*.cer`.
- `.htpasswd`, `*.htpasswd`.
- `secrets/`, `credentials/`.
- Archivos de autenticación y configuración sensible.
- Registros y resultados de auditoría con información personal.
- Archivos temporales y del sistema.

### Limitación

`.gitignore` evita que archivos nuevos se rastreen, pero no elimina archivos ya versionados. Si un archivo sensible ya fue confirmado en el historial, se requiere rotación de credenciales y una evaluación adicional.

---

## 6. Riesgos detectados

| Nivel | Riesgo | Recomendación |
|---|---|---|
| Alto | Credenciales expuestas no rotadas | Rotar todas las contraseñas y tokens; verificar usuarios y servicios |
| Bajo | Los perfiles web de Mongo Express no distinguen privilegios dentro de la UI | La interfaz es de solo lectura; usar instancias separadas si se requieren roles distintos |
| Medio | Documentación pública incluye IP, usuarios y rutas | Evaluar redacción antes de publicar |
| Medio | GraphQL no implementa autenticación a nivel de aplicación | Añadir autenticación o restringir por Nginx |
| Medio | Consultas históricas sin límite ni proyección | Restringir, limitar o retirar |
| Bajo | PDF académico no revisado en contenido | Revisar antes de publicación pública |
| Bajo | Dependencia de DNS y certificados | Monitorear renovación y disponibilidad |

---

## 7. Acciones realizadas

- Se sustituyeron credenciales de ejemplo por marcadores ficticios.
- Se amplió `.gitignore` para cubrir respaldos, certificados y archivos sensibles.
- Se eliminó cualquier credencial literal de la configuración versionada.
- Se documentó el uso de variables de entorno.
- Se documentó la rotación pendiente sin revelar secretos.
- Se evitó reproducir contenido confidencial en la terminal y en la documentación.
- No se reescribió el historial Git.
- No se ejecutaron comandos de publicación ni de modificación de ramas.

---

## 8. Acciones pendientes

1. Rotar todas las credenciales expuestas.
2. Revisar periódicamente `/etc/nginx/htpasswd-xicode-nosql` y sus permisos (`640`, `root:www-data`).
3. Revisar el contenido del PDF antes de una publicación pública.
4. Valorar la redacción de IP, usuarios y rutas internas en documentos públicos.
5. Añadir autenticación a GraphQL si se expone fuera del entorno controlado.
6. Revisar los logs para confirmar que no contienen cadenas de conexión.
7. Verificar que no existan archivos sensibles no rastreados en la carpeta de trabajo.
8. Considerar un análisis de secretos con una herramienta especializada antes de publicar.

---

## 9. Conclusión

Los archivos versionados revisados no contienen credenciales reales. El proyecto utiliza variables de entorno y un archivo de ejemplo con valores ficticios. La autenticación web de Mongo Express se separó de las credenciales raíz y se gestiona con usuarios dedicados en Nginx. La principal tarea pendiente es la rotación de credenciales que hayan estado expuestas.

La revisión reduce el riesgo de exposición accidental, pero no constituye una certificación de seguridad. Antes de publicar el repositorio debe realizarse una revisión final de secretos y datos personales.
