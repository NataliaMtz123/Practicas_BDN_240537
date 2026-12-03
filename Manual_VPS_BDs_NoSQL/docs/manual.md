# Manual de instalación y configuración de bases de datos NoSQL en un VPS Ubuntu

## 1. Portada

**UNIVERSIDAD TECNOLÓGICA DE XICOTEPEC DE JUÁREZ**

**Programa educativo:** Ingeniería en Tecnologías de la Información e Innovación Digital

**Asignatura:** Optativa I. Bases de Datos en la Nube

**Unidad II:** Implementación y administración de bases de datos NoSQL en la nube

---

### MANUAL DE INSTALACIÓN Y CONFIGURACIÓN DE BASES DE DATOS NoSQL EN UN VPS UBUNTU

**Tecnologías implementadas:**

MongoDB 7.0.48 | Mongo Express 1.0.2 | Docker | Docker Compose | GraphQL | Node.js 22 | Nginx | UFW | Let's Encrypt

---

**Presenta:** Ingrid Natalia Martínez Carrasco

**Matrícula:** 240537

**Docente:** M.T.I. Marco A. Ramírez Hernández

**Periodo académico:** Septiembre–Diciembre 2026

**Lugar:** Xicotepec de Juárez, Puebla, México

**Fecha:** Diciembre de 2026

---

## 2. Introducción

El presente manual documenta la instalación, configuración, operación, aseguramiento y auditoría de un entorno de bases de datos NoSQL en un servidor privado virtual (VPS) con Ubuntu 24.04 LTS.

La implementación utiliza Docker Compose para administrar tres servicios principales:

- **MongoDB 7.0.48** como gestor de bases de datos documental.
- **Mongo Express 1.0.2** como interfaz web de administración en modo de solo lectura.
- **GraphQL** como API de consulta desarrollada con Node.js 22 y Express.

El acceso público se realiza mediante **Nginx** como proxy inverso y certificados **HTTPS** emitidos por **Let's Encrypt**, con renovación automática mediante **Certbot**. El firewall **UFW** restringe la exposición de puertos. MongoDB no está publicado directamente en Internet.

La base de datos principal es `db_test`, con tres colecciones de negocio, cinco vistas, nueve índices y validadores JSON Schema en modo `strict`. La auditoría verificó la integridad de 44 documentos y la restauración correcta de un respaldo final.

> **Nota:** los comandos de este manual se documentan como referencia. No deben ejecutarse sobre producción sin autorización y sin haber verificado previamente el entorno.

---

## 3. Objetivos

### 3.1. Objetivo general

Implementar y documentar un entorno de bases de datos NoSQL en un VPS Ubuntu mediante Docker Compose, integrando MongoDB, Mongo Express y GraphQL con proxy inverso, HTTPS, firewall, respaldos y controles de acceso.

### 3.2. Objetivos específicos

- Configurar un entorno de trabajo en Ubuntu Server 24.04 LTS.
- Administrar contenedores mediante Docker Compose.
- Implementar MongoDB con autenticación y almacenamiento persistente.
- Crear usuarios, roles y privilegios conforme al principio de mínimo privilegio.
- Configurar Mongo Express para administración de solo lectura.
- Implementar una API GraphQL de consulta con proyecciones y límites.
- Publicar los servicios mediante Nginx y HTTPS.
- Configurar UFW para restringir puertos.
- Automatizar la renovación de certificados con Certbot.
- Ejecutar respaldos y validar restauraciones.
- Auditar documentos, vistas, índices y validadores.
- Organizar evidencias técnicas y documentación del proyecto.

---

## 4. Requisitos previos

### 4.1. Infraestructura

- VPS con Ubuntu 24.04 LTS.
- Acceso SSH administrativo.
- Dirección IP pública y resolución DNS para los nombres utilizados.
- Puertos 80 y 443 disponibles para Let's Encrypt y HTTPS.
- Espacio en disco suficiente para el volumen de MongoDB y los respaldos.

### 4.2. Herramientas

| Herramienta | Uso |
|---|---|
| Docker Engine | Ejecución de contenedores |
| Docker Compose | Orquestación del proyecto |
| MongoDB 7.0.48 | Base de datos |
| Mongo Express 1.0.2 | Administración web |
| Node.js 22 | API GraphQL |
| Nginx | Proxy inverso |
| UFW | Firewall |
| Certbot + plugin Nginx | Certificados HTTPS |
| MongoDB Database Tools | `mongodump` y `mongorestore` |
| Git y GitHub | Control de versiones |
| Windows PowerShell / cURL | Pruebas de la API |

### 4.3. Puertos

| Servicio | Puerto local | Exposición |
|---|---:|---|
| MongoDB | 27017 | Solo `127.0.0.1`, no Internet |
| Mongo Express | 8081 | Solo `127.0.0.1`, publicado por Nginx |
| GraphQL | 4000 | Solo `127.0.0.1`, publicado por Nginx |
| HTTP | 80 | Público, redirección a HTTPS |
| HTTPS | 443 | Público |

### 4.4. Variables de entorno

El proyecto utiliza un archivo `.env` local, nunca versionado. El archivo [`.env.example`](../.env.example) contiene únicamente valores ficticios.

Variables requeridas:

- `MONGO_ROOT_USER`
- `MONGO_ROOT_PASSWORD`
- `GRAPHQL_MONGO_USER`
- `GRAPHQL_MONGO_PASSWORD`
- `GRAPHQL_MONGO_URI`
- `MONGO_EXPRESS_READ_URI`

Para crear el archivo local:

```bash
cp .env.example .env
```

Después se deben sustituir los valores ficticios por credenciales reales y restringir permisos:

```bash
chmod 600 .env
```

> No se deben publicar contraseñas, cadenas de conexión ni tokens en el repositorio, en la terminal compartida o en capturas de pantalla.

---

## 5. Arquitectura

### 5.1. Diagrama general

```mermaid
flowchart TB
    U[Usuario / Evaluador] -->|HTTPS 443| NG[Nginx<br>Proxy inverso]
    U -->|HTTP 8081| ORIG[xicode.site:8081<br>Redirección a HTTPS]

    subgraph VPS["VPS Ubuntu 24.04 LTS — 148.113.247.81"]
        NG -->|127.0.0.1:8081| ME[Mongo Express 1.0.2<br>solo lectura]
        NG -->|127.0.0.1:4000| GQL[GraphQL / Node.js 22]
        ME -->|nosql_net:27017| DB[(MongoDB 7.0.48)]
        GQL -->|nosql_net:27017| DB
        DB --> VOL[(Volumen mongodb_data)]
        FW[UFW] -.->|filtra puertos públicos| NG
        LE[Let's Encrypt / Certbot] -.->|certificados y renovación| NG
    end

    DB -.->|no expuesto a Internet| X[Sin acceso directo]
```

### 5.2. Comunicación entre componentes

```mermaid
sequenceDiagram
    participant C as Cliente
    participant N as Nginx
    participant G as GraphQL
    participant M as Mongo Express
    participant D as MongoDB

    C->>N: GET https://graphql240537.../graphql
    N->>G: Proxy a 127.0.0.1:4000
    G->>D: Consulta autenticada en nosql_net:27017
    D-->>G: Documentos proyectados
    G-->>N: Respuesta JSON GraphQL
    N-->>C: HTTPS 200

    C->>N: GET https://mongo240537.../db/db_test/
    N->>M: Proxy a 127.0.0.1:8081
    M->>D: Conexión de solo lectura
    D-->>M: Colecciones y documentos
    M-->>N: Interfaz web
    N-->>C: HTTPS 200
```

### 5.3. Flujo de una consulta GraphQL

```mermaid
sequenceDiagram
    participant W as PowerShell / cURL
    participant N as Nginx HTTPS
    participant A as API GraphQL
    participant M as MongoDB db_test
    participant V as Vista o colección

    W->>N: POST /graphql (query + variables)
    N->>A: Proxy a 127.0.0.1:4000
    A->>M: find con proyección, limit y maxTimeMS
    M->>V: Lectura
    V-->>M: Documentos
    M-->>A: Resultado BSON
    A-->>N: JSON GraphQL
    N-->>W: HTTPS 200
```

### 5.4. Contenedores de producción

| Contenedor | Puerto local | Estado verificado |
|---|---:|---|
| `natalia-nosql-mongodb-1` | 27017 | Activo |
| `natalia-nosql-mongo-express-1` | 8081 | Activo |
| `natalia-nosql-graphql-1` | 4000 | Activo |

Los tres contenedores:

- Publican sus puertos en `127.0.0.1`.
- Utilizan la política `restart: unless-stopped`.
- Comparten la red interna `nosql_net`.
- Dependen del servicio `mongodb` en el orden definido por Docker Compose.

MongoDB no está expuesto directamente a Internet.

---

## 6. Acceso y organización del VPS

### 6.1. Acceso SSH

**Terminal:** PowerShell (Windows)

```powershell
ssh ubuntu@148.113.247.81
```

La autenticación debe realizarse preferentemente con llave SSH. Si se utiliza contraseña, debe ser robusta y no debe compartirse.

### 6.2. Verificación del sistema

**Terminal:** Ubuntu (SSH)

```bash
cat /etc/os-release
uname -a
```

### 6.3. Actualización de paquetes

**Terminal:** Ubuntu (SSH)

```bash
sudo apt update
sudo apt upgrade
```

Comandos de referencia. No deben ejecutarse durante una ventana de mantenimiento no autorizada.

### 6.4. Organización del proyecto

El manual histórico registra el directorio:

```text
/home/natalia.martinez/Manual_VPS_BDs_NoSQL/
```

Los respaldos permanentes verificados se encuentran en:

```text
/home/ubuntu/backups_db/
```

> Antes de ejecutar comandos, confirmar la ruta vigente del proyecto en el servidor. No se debe asumir que la ruta histórica sigue siendo la misma.

### 6.5. Estructura local del repositorio

```text
Manual_VPS_BDs_NoSQL/
├── README.md
├── .gitignore
├── .env.example
├── docker-compose.yml
├── init.sql
├── Reporte_Unidad2_Equipo.pdf
├── docs/
│   ├── manual.md
│   ├── auditoria.md
│   ├── guia_capturas.md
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
│   └── src/server.js
└── evidencias/
```

---

## 7. Instalación y configuración de Docker

### 7.1. Descripción

Docker permite ejecutar aplicaciones en contenedores aislados. Docker Compose define y administra los servicios del proyecto mediante un archivo YAML.

### 7.2. Verificación de Docker Engine

**Terminal:** Ubuntu (SSH)

```bash
sudo docker --version
sudo systemctl status docker --no-pager
```

### 7.3. Verificación de Docker Compose

**Terminal:** Ubuntu (SSH)

```bash
sudo docker compose version
```

### 7.4. Configuración del proyecto

Archivo principal: `docker-compose.yml`.

Nombre del proyecto:

```text
natalia-nosql
```

Servicios:

- `mongodb`: imagen `mongo:7.0`.
- `mongo-express`: imagen `mongo-express:1.0.2`.
- `graphql`: construcción local desde `./graphql`.

Red interna:

```text
nosql_net
```

Volumen persistente:

```text
mongodb_data
```

### 7.5. Administración de contenedores

**Terminal:** Ubuntu (SSH)

```bash
sudo docker ps --filter "name=natalia-nosql"
sudo docker compose --project-directory /ruta/al/proyecto ps
```

Inicio de servicios, solo como referencia:

```bash
sudo docker compose --project-directory /ruta/al/proyecto up -d --build
```

> No ejecutar `docker compose up` sobre producción sin autorización. No ejecutar `docker compose down -v`, porque eliminaría el volumen de datos.

### 7.6. Verificación de puertos

```bash
sudo docker port natalia-nosql-mongodb-1
sudo docker port natalia-nosql-mongo-express-1
sudo docker port natalia-nosql-graphql-1
```

Resultado esperado: puertos publicados en `127.0.0.1`.

---

## 8. Configuración de Docker Compose

### 8.1. Servicio MongoDB

```yaml
mongodb:
  image: mongo:7.0
  restart: unless-stopped
  environment:
    MONGO_INITDB_ROOT_USERNAME: ${MONGO_ROOT_USER}
    MONGO_INITDB_ROOT_PASSWORD: ${MONGO_ROOT_PASSWORD}
  volumes:
    - mongodb_data:/data/db
  networks:
    - nosql_net
  ports:
    - "127.0.0.1:27017:27017"
```

Características:

- Autenticación inicial mediante usuario raíz.
- Persistencia en el volumen `mongodb_data`.
- Puerto limitado a la interfaz local.
- Reinicio automático salvo detención explícita.

### 8.2. Servicio Mongo Express

```yaml
mongo-express:
  image: mongo-express:1.0.2
  restart: unless-stopped
  depends_on:
    - mongodb
  environment:
    ME_CONFIG_MONGODB_URL: ${MONGO_EXPRESS_READ_URI}
    ME_CONFIG_MONGODB_ENABLE_ADMIN: "false"
    ME_CONFIG_OPTIONS_READONLY: "true"
    ME_CONFIG_BASICAUTH_ENABLED: "true"
    ME_CONFIG_BASICAUTH_USERNAME: ${MONGO_ROOT_USER}
    ME_CONFIG_BASICAUTH_PASSWORD: ${MONGO_ROOT_PASSWORD}
  networks:
    - nosql_net
  ports:
    - "127.0.0.1:8081:8081"
```

Características:

- Conexión mediante un usuario de solo lectura.
- Administración deshabilitada.
- Modo `readonly`.
- Autenticación básica habilitada.
- Puerto local publicado por Nginx.

### 8.3. Servicio GraphQL

```yaml
graphql:
  build:
    context: ./graphql
    dockerfile: Dockerfile
  restart: unless-stopped
  depends_on:
    - mongodb
  environment:
    PORT: "4000"
    MONGO_DB: db_test
    MONGO_URI: ${GRAPHQL_MONGO_URI}
  networks:
    - nosql_net
  ports:
    - "127.0.0.1:4000:4000"
```

Características:

- Imagen construida con Node.js 22 sobre Alpine.
- Conexión a `db_test` mediante usuario de aplicación.
- Puerto local publicado por Nginx.
- Variables sensibles inyectadas desde `.env`.

### 8.4. Validación de la configuración

**Terminal:** Ubuntu (SSH)

```bash
docker compose config
```

Este comando valida la sintaxis y muestra la configuración resuelta. No inicia contenedores.

### 8.5. Consistencia entre Compose y `.env.example`

Variables utilizadas por `docker-compose.yml`:

| Variable | Servicio |
|---|---|
| `MONGO_ROOT_USER` | MongoDB y autenticación básica de Mongo Express |
| `MONGO_ROOT_PASSWORD` | MongoDB y autenticación básica de Mongo Express |
| `GRAPHQL_MONGO_URI` | GraphQL |
| `MONGO_EXPRESS_READ_URI` | Mongo Express |

Variables documentadas adicionalmente para construcción de URIs:

- `GRAPHQL_MONGO_USER`
- `GRAPHQL_MONGO_PASSWORD`

El archivo [`.env.example`](../.env.example) incluye todas ellas con valores ficticios.

---

## 9. Configuración de MongoDB

### 9.1. Descripción

MongoDB es un sistema gestor de bases de datos NoSQL orientado a documentos. Almacena información en documentos BSON organizados en colecciones.

### 9.2. Persistencia

El volumen `mongodb_data` se monta en:

```text
/data/db
```

Esto conserva la información aunque el contenedor se reinicie o se recree, siempre que el volumen no se elimine.

### 9.3. Verificación del contenedor

**Terminal:** Ubuntu (SSH)

```bash
sudo docker ps --filter "name=natalia-nosql-mongodb"
sudo docker logs --tail 30 natalia-nosql-mongodb-1
```

### 9.4. Acceso a MongoDB Shell

**Terminal:** Ubuntu (SSH)

```bash
sudo docker exec -it natalia-nosql-mongodb-1 mongosh
```

Para autenticarse sin escribir la contraseña en el historial:

**Terminal:** mongosh

```javascript
use admin
db.auth("admin_nosql", passwordPrompt())
```

> No incluir contraseñas reales en comandos, documentación ni capturas.

### 9.5. Base de datos principal

```text
db_test
```

### 9.6. Verificación de la base

**Terminal:** mongosh

```javascript
use db_test
show collections
db.getCollectionNames()
```

### 9.7. Estado del servicio

Se verificó que el contenedor MongoDB permaneció en ejecución y que `db_test` estuvo disponible para las pruebas. Mongo Express y GraphQL se conectaron mediante la red interna `nosql_net`.

---

## 10. Usuarios, roles y permisos

### 10.1. Usuarios verificados

| Usuario | Base de autenticación | Rol |
|---|---|---|
| `admin_nosql` | `admin` | `root` |
| `marco.ramirez` | `admin` | `root` |
| `app_web` | `db_test` | `readWrite` |
| `app_movil` | `db_test` | `readWrite` |
| `usuario_consulta` | `db_test` | `rol_consulta` |
| `evaluador_lectura` | `db_test` | `read` y `rol_lectura_system_views` |

### 10.2. Roles personalizados

- `rol_consulta`: permite consultas `find` sobre las colecciones ordinarias de `db_test`.
- `rol_lectura_system_views`: concede únicamente `find`, `collStats` y `listIndexes` sobre `system.views`.

Ejemplo ilustrativo de definición, sujeto a la configuración real del servidor:

**Terminal:** mongosh (administrador)

```javascript
use db_test

db.createRole({
  role: "rol_consulta",
  privileges: [
    {
      resource: { db: "db_test", collection: "" },
      actions: ["find"]
    }
  ],
  roles: []
})

db.createRole({
  role: "rol_lectura_system_views",
  privileges: [
    {
      resource: { db: "db_test", collection: "system.views" },
      actions: ["find", "collStats", "listIndexes"]
    }
  ],
  roles: []
})
```

> El ejemplo anterior es conceptual. La definición exacta debe verificarse en producción con `db.getRole()` antes de reproducirla.

### 10.3. Creación de usuarios

Ejemplo con solicitud interactiva de contraseña:

**Terminal:** mongosh

```javascript
use db_test

db.createUser({
  user: "app_web",
  pwd: passwordPrompt(),
  roles: [{ role: "readWrite", db: "db_test" }]
})

db.createUser({
  user: "usuario_consulta",
  pwd: passwordPrompt(),
  roles: [{ role: "rol_consulta", db: "db_test" }]
})

db.createUser({
  user: "evaluador_lectura",
  pwd: passwordPrompt(),
  roles: [
    { role: "read", db: "db_test" },
    { role: "rol_lectura_system_views", db: "db_test" }
  ]
})
```

No se deben copiar contraseñas reales a este documento.

### 10.4. Principio de mínimo privilegio

- Los usuarios de aplicación no deben ser `root`.
- GraphQL utiliza un usuario con permisos limitados a `db_test`.
- Mongo Express utiliza un usuario de solo lectura.
- Los usuarios de consulta solo ejecutan `find`.
- Los usuarios administrativos se reservan para tareas de administración.
- Las credenciales deben rotarse si estuvieron expuestas.

### 10.5. Usuarios web de Nginx

Usuarios web configurados:

- `evaluador240537`
- `marco.ramirez`
- `yazmin.esquivel`
- `natalia.carrasco`

No se incluyen contraseñas. La autenticación web es independiente de los usuarios de MongoDB y debe administrarse con credenciales robustas.

### 10.6. Separación de usuarios

| Capa | Usuario | Función |
|---|---|---|
| MongoDB | `admin_nosql`, `marco.ramirez` | Administración |
| MongoDB | `app_web`, `app_movil` | Aplicaciones con escritura |
| MongoDB | `usuario_consulta` | Consulta de colecciones |
| MongoDB | `evaluador_lectura` | Lectura de datos y vistas del sistema |
| Nginx | Usuarios web | Acceso a la interfaz publicada |
| Mongo Express | Autenticación básica | Acceso a la interfaz web |

```mermaid
flowchart LR
    subgraph Web["Acceso web"]
        WU[Usuarios web Nginx] --> NG[Nginx HTTPS]
        NG --> ME[Mongo Express<br>readonly]
        ME --> EL[evaluador_lectura<br>read + rol_lectura_system_views]
    end

    subgraph API["API GraphQL"]
        GQL[GraphQL] --> AW[app_web / app_movil<br>readWrite]
    end

    subgraph Admin["Administración"]
        ADM[admin_nosql / marco.ramirez<br>root] --> DB[(MongoDB db_test)]
        CON[usuario_consulta<br>rol_consulta] --> DB
    end

    EL --> DB
    AW --> DB
```

La separación reduce el impacto de una credencial comprometida.

### 10.7. Rotación pendiente

La rotación de todas las credenciales expuestas continúa pendiente. Debe realizarse antes de considerar el entorno definitivamente asegurado.

---

## 11. Colecciones, vistas, índices y validadores

### 11.1. Colecciones verificadas

| Colección | Documentos |
|---|---:|
| `user_addresses` | 20 |
| `product_reviews` | 11 |
| `sending_tracking` | 13 |
| **Total** | **44** |

### 11.2. Vistas verificadas

| Vista | Resultados |
|---|---:|
| `bdn240537_review_summary` | 11 |
| `bdn240537_active_reviews` | 11 |
| `bdn240537_shipment_summary` | 1 |
| `bdn240537_active_addresses` | 20 |
| `bdn240537_tracking_by_order` | 10 |

La vista `bdn240537_shipment_summary` reportó 13 envíos con estado `delivered`.

### 11.3. Índices verificados

**user_addresses**

- `_id_`
- `user_id_1_kind_1_deleted_at_1`

**product_reviews**

- `_id_`
- `user_id_1_order_id_1_product_id_1` (único)
- `product_id_1_deleted_at_1`

**sending_tracking**

- `_id_`
- `seller_user_id_1_shipment_status_1`
- `postgres_shipment_id_1` (único)
- `user_id_1_order_id_1`

Total: **nueve índices**.

### 11.4. Validadores

- Las tres colecciones cuentan con validadores JSON Schema en modo `strict`.
- Los 44 documentos cumplen las validaciones realizadas.
- No se detectaron errores de validación.

Las definiciones completas no estaban disponibles en los archivos fuente. Deben consultarse en producción y documentarse antes de reproducirlas.

### 11.5. Consulta de colecciones y opciones

**Terminal:** mongosh

```javascript
use db_test
db.getCollectionInfos({ name: "user_addresses" })
db.getCollectionInfos({ name: "product_reviews" })
db.getCollectionInfos({ name: "sending_tracking" })
```

Para consultar la definición de una vista:

```javascript
db.getCollectionInfos({ name: "bdn240537_review_summary" })
db.getCollectionInfos({ name: "bdn240537_active_reviews" })
db.getCollectionInfos({ name: "bdn240537_shipment_summary" })
db.getCollectionInfos({ name: "bdn240537_active_addresses" })
db.getCollectionInfos({ name: "bdn240537_tracking_by_order" })
```

### 11.6. Consulta de índices

```javascript
db.user_addresses.getIndexes()
db.product_reviews.getIndexes()
db.sending_tracking.getIndexes()
```

### 11.7. Comprobación de consultas

```javascript
db.user_addresses.find({ user_id: "usuario_ficticio_001" }).explain("executionStats")
db.product_reviews.find({ product_id: 101 }).explain("executionStats")
db.sending_tracking.find({ shipment_status: "delivered" }).explain("executionStats")
```

Los valores de ejemplo son ficticios. `explain()` permite revisar el plan de ejecución y los documentos examinados.

### 11.8. Diccionario de datos

El detalle de campos, tipos observados, restricciones pendientes, relaciones e índices se encuentra en [esquemas.md](../mongodb/esquemas.md).

---

## 12. Configuración de Mongo Express

### 12.1. Descripción

Mongo Express es una interfaz web para administrar bases de datos MongoDB. En este proyecto se configuró para acceso de solo lectura.

### 12.2. Contenedor

```text
natalia-nosql-mongo-express-1
```

Imagen:

```text
mongo-express:1.0.2
```

### 12.3. Configuración

- `ME_CONFIG_MONGODB_URL`: URI de solo lectura.
- `ME_CONFIG_MONGODB_ENABLE_ADMIN`: `false`.
- `ME_CONFIG_OPTIONS_READONLY`: `true`.
- `ME_CONFIG_BASICAUTH_ENABLED`: `true`.
- Autenticación básica mediante variables de entorno.
- Conexión interna a `mongodb:27017` mediante `nosql_net`.

### 12.4. Puerto

```text
127.0.0.1:8081:8081
```

### 12.5. Acceso local mediante túnel SSH

**Terminal:** PowerShell (Windows)

```powershell
ssh -L 8081:127.0.0.1:8081 ubuntu@148.113.247.81
```

Después, en el navegador local:

```text
http://127.0.0.1:8081
```

### 12.6. Acceso público

- Enlace original: `http://xicode.site:8081/db/db_test/`
- Acceso seguro: `https://mongo240537.148-113-247-81.sslip.io/db/db_test/`

El enlace original redirige a HTTPS. Los servicios se ejecutan en el VPS, por lo que no requieren mantener encendida la computadora local ni una sesión SSH abierta.

### 12.7. Verificación

**Terminal:** Ubuntu (SSH)

```bash
sudo docker ps --filter "name=natalia-nosql-mongo-express"
sudo docker logs --tail 30 natalia-nosql-mongo-express-1
```

### 12.8. Resultado

Mongo Express quedó integrado al proyecto, conectado a MongoDB mediante un usuario de solo lectura y disponible a través de HTTPS.

---

## 13. Configuración de GraphQL

El [catálogo actual](../graphql/consultas.md) documenta el despliegue en `https://xicode.site/graphql`. Las operaciones históricas descritas en esta sección se conservan en `/graphql?version=1`.

### 13.1. Descripción

GraphQL es un lenguaje de consultas para API que permite solicitar información específica mediante un esquema de datos definido.

### 13.2. Tecnologías

- Node.js 22.
- Express 4.
- GraphQL 16.
- `graphql-http`.
- MongoDB Node.js Driver 6.
- Docker y Docker Compose.

### 13.3. Estructura

```text
graphql/
├── Dockerfile
├── package.json
└── src/
    └── server.js
```

### 13.4. Contenedor

```text
natalia-nosql-graphql-1
```

Imagen construida con Node.js 22 sobre Alpine Linux.

### 13.5. Variables de entorno

- `PORT=4000`
- `MONGO_DB=db_test`
- `MONGO_URI=${GRAPHQL_MONGO_URI}`

La comunicación con MongoDB se realiza por la red interna `nosql_net`.

### 13.6. Endpoints

| Endpoint | Método | Función |
|---|---|---|
| `/health` | GET | Estado del servicio |
| `/graphql` | POST | Consultas GraphQL |

### 13.7. Verificación de salud

**Terminal:** Ubuntu (SSH) o PowerShell

```bash
curl http://127.0.0.1:4000/health
```

Respuesta esperada:

```json
{"status":"ok","servicio":"GraphQL","database":"db_test"}
```

### 13.8. Consultas disponibles

Consultas nuevas:

1. `userAddresses`
2. `productReviews`
3. `sendingTracking`
4. `reviewSummary`
5. `activeReviews`
6. `shipmentSummary`
7. `activeAddresses`
8. `trackingByOrder`

Consultas históricas:

- `mensaje`
- `productos`
- `producto`
- `productosPrueba`
- `productoPrueba`

Las consultas nuevas aplican:

- Proyección de campos permitidos.
- `limit` entre 1 y 100, con valor predeterminado 100.
- `maxTimeMS(5000)`.
- Solo lectura.

### 13.9. Mutaciones

El esquema actual solo registra `Query`. Las mutaciones públicas están deshabilitadas. Aunque el código conserva resolvers históricos, no están asociados al esquema y no pueden invocarse.

Las capturas CRUD anteriores se conservan como evidencia histórica, no como demostración de escrituras públicas actuales.

### 13.10. Ejemplo de consulta

**Terminal:** PowerShell

```powershell
$body = @{
  query = 'query($limit: Int) { userAddresses(limit: $limit) { country_code kind is_default status } }'
  variables = @{ limit = 5 }
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**Terminal:** Ubuntu o PowerShell con `curl.exe`

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query($limit: Int) { userAddresses(limit: $limit) { country_code kind is_default status } }","variables":{"limit":5}}'
```

El catálogo completo está en [consultas.md](../graphql/consultas.md).

### 13.11. Verificación del contenedor

```bash
sudo docker ps --filter "name=natalia-nosql-graphql"
sudo docker logs --tail 30 natalia-nosql-graphql-1
```

### 13.12. Resultado

La API respondió correctamente en `/health` y quedó integrada al proyecto Docker con conexión a `db_test`.

---

## 14. Proxy inverso con Nginx

### 14.1. Función

Nginx recibe las solicitudes públicas por los puertos 80 y 443 y las redirige a los servicios locales:

```text
https://mongo240537.148-113-247-81.sslip.io  -> 127.0.0.1:8081
https://graphql240537.148-113-247-81.sslip.io -> 127.0.0.1:4000
```

### 14.2. Verificación de Nginx

**Terminal:** Ubuntu (SSH)

```bash
sudo nginx -t
sudo systemctl status nginx --no-pager
sudo nginx -T | less
```

### 14.3. Ejemplo de configuración para GraphQL

> Ejemplo de referencia. La configuración real debe consultarse en `/etc/nginx/sites-available/` y validarse con `nginx -t`.

```nginx
server {
    listen 80;
    server_name graphql240537.148-113-247-81.sslip.io;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name graphql240537.148-113-247-81.sslip.io;

    ssl_certificate /etc/letsencrypt/live/graphql240537.148-113-247-81.sslip.io/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/graphql240537.148-113-247-81.sslip.io/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 14.4. Ejemplo de configuración para Mongo Express

```nginx
server {
    listen 80;
    server_name mongo240537.148-113-247-81.sslip.io;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl;
    server_name mongo240537.148-113-247-81.sslip.io;

    ssl_certificate /etc/letsencrypt/live/mongo240537.148-113-247-81.sslip.io/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/mongo240537.148-113-247-81.sslip.io/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8081;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### 14.5. Redirección del enlace original

El enlace `http://xicode.site:8081/db/db_test/` realiza una redirección HTTP hacia el acceso seguro HTTPS. La redirección debe verificarse con:

**Terminal:** PowerShell

```powershell
curl.exe -I http://xicode.site:8081/db/db_test/
```

### 14.6. Diagnóstico

| Síntoma | Revisión |
|---|---|
| Error 502 | Contenedor detenido, puerto incorrecto o `proxy_pass` mal configurado |
| Error 504 | Tiempo de espera del upstream |
| Error de certificado | Rutas de `fullchain.pem` y `privkey.pem` |
| Redirección incorrecta | `server_name` y bloque 80 |
| Cambios sin efecto | `sudo nginx -t` y recarga controlada |

---

## 15. Firewall UFW

### 15.1. Función

UFW restringe el acceso a los puertos públicos. Los servicios internos ya están vinculados a `127.0.0.1`, pero UFW añade una capa adicional.

### 15.2. Verificación del estado

**Terminal:** Ubuntu (SSH)

```bash
sudo ufw status verbose
sudo ufw status numbered
```

### 15.3. Reglas recomendadas

| Puerto | Protocolo | Acción | Uso |
|---|---|---|---|
| 22 | TCP | Allow / Limit | SSH administrativo |
| 80 | TCP | Allow | HTTP y validación Let's Encrypt |
| 443 | TCP | Allow | HTTPS |
| 27017 | TCP | Deny | MongoDB no público |
| 4000 | TCP | Deny | GraphQL solo por Nginx |
| 8081 | TCP | Deny | Mongo Express solo por Nginx |

Ejemplo de referencia:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw deny 27017/tcp
sudo ufw deny 4000/tcp
sudo ufw deny 8081/tcp
sudo ufw enable
```

> No ejecutar cambios de firewall sin una sesión de recuperación y autorización. Un error puede bloquear el acceso SSH.

### 15.4. Verificación de exposición

```bash
sudo ss -tulpn | grep -E ':(22|80|443|27017|4000|8081)'
```

Los puertos 27017, 4000 y 8081 deben escuchar en `127.0.0.1`; 80 y 443 pueden escuchar públicamente según Nginx.

---

## 16. Certificados HTTPS y renovación automática

### 16.1. Let's Encrypt y Certbot

Let's Encrypt emite certificados TLS gratuitos. Certbot automatiza la emisión y renovación.

### 16.2. Verificación de Certbot

**Terminal:** Ubuntu (SSH)

```bash
certbot --version
sudo systemctl list-timers | grep certbot
```

### 16.3. Emisión de certificados

Ejemplo de referencia con el plugin de Nginx:

```bash
sudo certbot --nginx -d mongo240537.148-113-247-81.sslip.io
sudo certbot --nginx -d graphql240537.148-113-247-81.sslip.io
```

Certbot solicita confirmación y puede ajustar la configuración de Nginx.

### 16.4. Verificación de certificados

```bash
sudo certbot certificates
```

### 16.5. Renovación automática

Certbot instala un temporizador o tarea programada. Para comprobar la renovación sin emitir un certificado real:

```bash
sudo certbot renew --dry-run
```

La simulación de renovación fue comprobada correctamente.

### 16.6. Verificación HTTPS

**Terminal:** PowerShell

```powershell
curl.exe -I https://mongo240537.148-113-247-81.sslip.io/db/db_test/
curl.exe -I https://graphql240537.148-113-247-81.sslip.io/health
```

### 16.7. Diagnóstico

| Síntoma | Revisión |
|---|---|
| Certificado no emitido | DNS, puerto 80, `server_name` |
| Renovación fallida | `certbot renew --dry-run`, logs de Certbot |
| HTTPS no responde | Nginx, UFW, puerto 443 |
| Certificado vencido | Estado del temporizador y logs |

---

## 17. Acceso remoto y enlaces

### 17.1. Enlaces documentados

| Servicio | Enlace |
|---|---|
| Mongo Express original | `http://xicode.site:8081/db/db_test/` |
| Mongo Express seguro | `https://mongo240537.148-113-247-81.sslip.io/db/db_test/` |
| GraphQL | `https://graphql240537.148-113-247-81.sslip.io/graphql` |
| GraphQL health | `https://graphql240537.148-113-247-81.sslip.io/health` |

El enlace original de Mongo Express redirige a HTTPS.

### 17.2. Disponibilidad

Los servicios se ejecutan directamente en el VPS, por lo que no requieren mantener encendida la computadora local ni una sesión SSH abierta.

No se garantiza disponibilidad absoluta: depende del VPS, la conectividad, el DNS y la renovación de certificados.

### 17.3. Acceso de administración

Para tareas administrativas, se recomienda usar SSH y túneles locales en lugar de exponer puertos adicionales:

```powershell
ssh -L 4000:127.0.0.1:4000 ubuntu@148.113.247.81
ssh -L 8081:127.0.0.1:8081 ubuntu@148.113.247.81
ssh -L 27017:127.0.0.1:27017 ubuntu@148.113.247.81
```

---

## 18. Respaldos

### 18.1. Importancia

Los respaldos permiten recuperar información ante errores, fallas o eliminaciones accidentales. Deben almacenarse en una ubicación segura, con permisos restringidos y verificarse periódicamente.

### 18.2. Respaldos documentados

| Respaldo | Fecha | Tamaño aproximado | Permisos |
|---|---|---:|---|
| `db_test_before_update_2026-12-01.archive` | 2026-12-01 | 47 KB | 600 |
| `BDN-Mongo-db_test-FINAL-2026-12-02.archive` | 2026-12-02 | 60 KB | 600 |

Ubicación permanente:

```text
/home/ubuntu/backups_db/
```

SHA256 del respaldo final:

```text
f8c583c592a9535769ba120012e43bd96b7f07fa8d668e60eb54bd6f0bd774de
```

### 18.3. Generación con mongodump

**Terminal:** Ubuntu (SSH)

```bash
mkdir -p /home/ubuntu/backups_db
chmod 700 /home/ubuntu/backups_db

mongodump \
  --uri="$MONGO_URI" \
  --db=db_test \
  --archive=/home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-$(date +%F).archive

chmod 600 /home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-$(date +%F).archive
```

La variable `MONGO_URI` debe contener una URI autenticada y no debe imprimirse en la terminal compartida.

### 18.4. Verificación SHA256

```bash
sha256sum /home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-2026-12-02.archive
```

Resultado esperado:

```text
f8c583c592a9535769ba120012e43bd96b7f07fa8d668e60eb54bd6f0bd774de
```

### 18.5. Conservación

- Mantener permisos `600`.
- Conservar copias en una ubicación segura.
- No copiar respaldos reales al repositorio.
- Excluir `.archive`, `.archive.gz`, `.bson`, `.dump`, `.bak` y `.backup` mediante `.gitignore`.
- Considerar cifrado y almacenamiento externo para copias de largo plazo.

### 18.6. Alcance

El respaldo de `db_test` no incluye necesariamente todos los usuarios, roles y configuraciones del servidor. Los usuarios y roles deben respaldarse o documentarse por separado.

El procedimiento detallado se encuentra en [respaldos.md](./respaldos.md).

---

## 19. Restauración

### 19.1. Principio de seguridad

Las restauraciones de prueba deben realizarse en un contenedor temporal aislado o en una base de datos separada, nunca directamente sobre producción.

### 19.2. Contenedor temporal aislado

**Terminal:** Ubuntu (SSH)

```bash
docker run -d \
  --name mongo-audit-temp \
  -p 127.0.0.1:27018:27017 \
  -v /home/ubuntu/backups_db:/backup:ro \
  mongo:7.0.48
```

### 19.3. Restauración con mongorestore

```bash
docker exec mongo-audit-temp mongorestore \
  --archive=/backup/BDN-Mongo-db_test-FINAL-2026-12-02.archive \
  --nsFrom='db_test.*' \
  --nsTo='db_test_restauracion.*'
```

### 19.4. Verificación de documentos

**Terminal:** Ubuntu (SSH)

```bash
docker exec -it mongo-audit-temp mongosh db_test_restauracion --eval '
  print("user_addresses: " + db.user_addresses.countDocuments({}));
  print("product_reviews: " + db.product_reviews.countDocuments({}));
  print("sending_tracking: " + db.sending_tracking.countDocuments({}));
'
```

Resultado esperado: 20, 11 y 13 documentos.

### 19.5. Verificación de vistas

```bash
docker exec -it mongo-audit-temp mongosh db_test_restauracion --eval '
  db.getCollectionNames().filter(n => db.getCollectionInfos({name:n})[0].type === "view")
'
```

### 19.6. Comparación

La comparación debe realizarse con JSON extendido (EJSON), ordenando por `_id` y comparando tipos y valores. El procedimiento se documenta en [auditoria.md](./auditoria.md).

### 19.7. Eliminación controlada

```bash
docker rm -f mongo-audit-temp
```

### 19.8. Resultado verificado

La restauración del respaldo final recuperó:

- 44 documentos.
- 5 vistas.
- 0 errores.
- 100 % de coincidencia respecto de los documentos originales comparados.

La restauración original presentó una advertencia de compatibilidad entre MongoDB 8.0.34 y MongoDB 7.0.48, aunque recuperó correctamente los 44 documentos.

---

## 20. Auditoría

### 20.1. Alcance

La auditoría se centró en `db_test`, sus tres colecciones, cinco vistas, nueve índices y tres validadores JSON Schema. También verificó autenticación, respaldo, restauración, contenedores, puertos y HTTPS.

### 20.2. Resultados principales

| Indicador | Resultado |
|---|---|
| Documentos originales | 44 |
| Documentos recuperados | 44 |
| Documentos idénticos | 44 |
| Documentos diferentes | 0 |
| Documentos perdidos | 0 |
| Documentos adicionales en la comparación original | 0 |
| Coincidencia | 100 % |
| Colecciones válidas | 3 |
| Validadores JSON Schema | 3 |
| Índices | 9 |
| Vistas funcionales | 5 |
| Errores de validación | 0 |
| Inconsistencias `order_id` / `user_id` | 0 en 35 registros |
| Órdenes distintas | 11 |
| Restauración del respaldo final | Exitosa |
| Contenedor temporal | Eliminado |
| Contenedores de producción activos | 3 |
| Certificados HTTPS | Funcionales |
| Renovación simulada | Correcta |

### 20.3. Limitaciones

- Las referencias externas a MySQL no pudieron verificarse por falta de acceso autorizado.
- PostgreSQL y pgAdmin se agregaron como módulo local de práctica; no formaban parte del VPS original.
- Las definiciones completas de los validadores no estaban disponibles.
- El informe no constituye una certificación absoluta de seguridad.
- La rotación de credenciales expuestas continúa pendiente.

El informe completo está en [auditoria.md](./auditoria.md).

---

## 21. Solución de problemas

### 21.1. Contenedores

| Síntoma | Comando de diagnóstico | Acción |
|---|---|---|
| Contenedor no inicia | `docker compose ps` | Revisar estado y logs |
| Reinicio constante | `docker logs --tail 100 <contenedor>` | Corregir configuración o variables |
| Puerto ocupado | `sudo ss -tulpn` | Identificar proceso y ajustar |
| Red interna incorrecta | `docker network inspect natalia-nosql_nosql_net` | Verificar conexión de servicios |

### 21.2. Autenticación MongoDB

| Síntoma | Causa probable | Acción |
|---|---|---|
| `Authentication failed` | Usuario, contraseña o `authSource` incorrecto | Verificar usuario y base de autenticación |
| Error con caracteres especiales | Contraseña no codificada en URL | Codificar la contraseña en la URI |
| Permisos insuficientes | Rol inadecuado | Revisar roles y privilegios |
| Cambio de contraseña no aplicado | `.env` desincronizado | Verificar sincronización y reiniciar el servicio correspondiente |

No imprimir la URI completa en la terminal compartida.

### 21.3. Mongo Express

| Síntoma | Causa probable | Acción |
|---|---|---|
| No conecta a MongoDB | URI incorrecta o usuario sin permisos | Verificar `MONGO_EXPRESS_READ_URI` |
| Interfaz en solo lectura | Configuración intencional | No modificar sin autorización |
| Error de autenticación básica | Credenciales web incorrectas | Verificar variables de autenticación |
| Error 502 en Nginx | Contenedor detenido o puerto incorrecto | Revisar logs y `proxy_pass` |

### 21.4. GraphQL

| Síntoma | Causa probable | Acción |
|---|---|---|
| `ERROR: Falta MONGO_URI` | Variable no definida | Configurar `.env` |
| Error de conexión | MongoDB no disponible o URI incorrecta | Revisar logs y `/health` |
| Error de límite | `limit` fuera de 1–100 | Ajustar el valor |
| Mutación no disponible | Esquema solo con `Query` | Usar procedimientos administrativos |
| Respuesta lenta | Consulta costosa | Revisar índices y `explain()` |

### 21.5. Nginx y HTTPS

| Síntoma | Causa probable | Acción |
|---|---|---|
| 502 Bad Gateway | Upstream no disponible | Verificar contenedor y puerto |
| 504 Gateway Timeout | Upstream lento | Revisar carga y tiempo de espera |
| Certificado inválido | Rutas o emisión incorrecta | Revisar `certbot certificates` |
| Renovación fallida | DNS, puerto 80 o permisos | Ejecutar `certbot renew --dry-run` |

### 21.6. Respaldos

| Síntoma | Causa probable | Acción |
|---|---|---|
| Permiso denegado | Archivo o directorio sin permisos | Ajustar propietario y `chmod 600` |
| SHA256 no coincide | Archivo alterado o copia incompleta | Regenerar el respaldo |
| Restauración con advertencia | Diferencia de versiones | Alinear Database Tools con el servidor |
| Espacio insuficiente | Disco lleno | Revisar `df -h` y `docker system df` |

---

## 22. Mantenimiento preventivo

### 22.1. Rutina recomendada

| Frecuencia | Tarea |
|---|---|
| Diaria | Revisar estado de contenedores y espacio en disco |
| Semanal | Revisar logs de MongoDB, GraphQL, Nginx y Certbot |
| Semanal | Verificar respaldos y permisos |
| Mensual | Probar restauración en entorno aislado |
| Mensual | Revisar usuarios, roles y privilegios |
| Mensual | Revisar renovación de certificados |
| Trimestral | Rotar credenciales y revisar dependencias |
| Semestral | Revisar validadores, índices y vistas |

### 22.2. Comandos de diagnóstico

**Terminal:** Ubuntu (SSH)

```bash
sudo docker ps
sudo docker compose ps
df -h
docker system df
sudo nginx -t
sudo certbot certificates
sudo ufw status verbose
```

### 22.3. Actualizaciones

Antes de actualizar imágenes o dependencias:

1. Generar un respaldo verificado.
2. Revisar notas de versión.
3. Probar en un entorno aislado.
4. Validar la configuración con `docker compose config`.
5. Programar una ventana de mantenimiento.
6. Tener un plan de reversión.

No actualizar MongoDB de versión mayor sin seguir el procedimiento oficial de compatibilidad.

### 22.4. Registros

```bash
sudo docker logs --tail 100 natalia-nosql-mongodb-1
sudo docker logs --tail 100 natalia-nosql-mongo-express-1
sudo docker logs --tail 100 natalia-nosql-graphql-1
sudo journalctl -u nginx --no-pager -n 100
sudo journalctl -u certbot --no-pager -n 100
```

---

## 23. Recomendaciones de seguridad

1. **Rotar todas las credenciales expuestas.** Incluye usuarios de MongoDB, autenticación básica y usuarios web.
2. **Separar credenciales de autenticación básica de Mongo Express** de las credenciales raíz de MongoDB.
3. **Aplicar mínimo privilegio** en todos los usuarios.
4. **No versionar `.env`** ni respaldos.
5. **Usar llaves SSH** y deshabilitar autenticación por contraseña cuando sea posible.
6. **Restringir SSH** por IP o mediante VPN cuando sea viable.
7. **Mantener UFW activo** y revisar reglas periódicamente.
8. **Verificar HTTPS y renovación** de certificados.
9. **Cifrar respaldos** y almacenarlos fuera del servidor.
10. **Monitorear logs** y alertas de errores.
11. **Revisar permisos de archivos** sensibles con `chmod 600`.
12. **Documentar y versionar los validadores** en un repositorio controlado.
13. **Restringir o retirar consultas históricas** sin límite ni proyección.
14. **Añadir autenticación a GraphQL** si se expone fuera del entorno controlado.
15. **No ejecutar comandos destructivos** sin respaldo y autorización.

> La seguridad es un proceso continuo. Este manual no garantiza que el entorno esté libre de vulnerabilidades.

---

## 24. Resultados obtenidos

### 24.1. Infraestructura

Se implementó un VPS Ubuntu 24.04 LTS con Docker, Docker Compose, Nginx, UFW y certificados HTTPS. Los tres contenedores de producción permanecieron activos.

### 24.2. MongoDB

Se configuró MongoDB 7.0.48 con autenticación, persistencia, usuarios, roles, validadores, índices y vistas. La base `db_test` contiene 44 documentos en tres colecciones.

### 24.3. Mongo Express

Se integró Mongo Express 1.0.2 en modo de solo lectura, con acceso mediante HTTPS y redirección desde el enlace original.

### 24.4. GraphQL

Se implementó una API GraphQL con Node.js 22, Express y el controlador de MongoDB. Se añadieron ocho consultas de solo lectura con proyecciones y límites. Las mutaciones públicas están deshabilitadas.

### 24.5. Respaldos y auditoría

Se generaron respaldos con permisos `600`, se verificó SHA256 y se restauró el respaldo final en un contenedor temporal aislado. La auditoría confirmó 44 documentos idénticos, cero pérdidas, cinco vistas funcionales y nueve índices.

### 24.6. Evidencias históricas

Las capturas 42 a 49 documentan las pruebas CRUD históricas de GraphQL y la verificación de contenedores:

```text
42_GraphQL_CRUD_Crear_Producto.png
43_GraphQL_CRUD_Consultar_Producto.png
44_GraphQL_CRUD_Actualizar_Producto.png
45_GraphQL_Verificacion_Actualizacion.png
46_GraphQL_CRUD_Eliminar_Producto.png
47_GraphQL_Verificacion_Eliminacion.png
48_GraphQL_Verificacion_Datos_Originales.png
49_Docker_Verificacion_Final_Contenedores.png
```

Estas capturas deben conservarse como evidencia histórica y no como demostración de que las escrituras públicas estén habilitadas actualmente.

---

## 25. Conclusiones

La práctica permitió implementar y documentar un entorno de bases de datos NoSQL en un VPS Ubuntu, integrando MongoDB, Mongo Express y GraphQL mediante Docker Compose, con proxy inverso, HTTPS, firewall, validadores, índices, vistas y respaldos.

La auditoría confirmó la integridad de los 44 documentos comparados, la restauración correcta del respaldo final y la operación de los tres contenedores de producción. También identificó tareas pendientes, principalmente la rotación de credenciales, la separación de credenciales de autenticación básica y la documentación completa de los validadores.

El uso de Docker facilitó la organización de los componentes. La incorporación de Nginx, UFW y Let's Encrypt permitió publicar los servicios de forma controlada. La API GraphQL quedó limitada a consultas de solo lectura con proyecciones y límites, reduciendo la superficie de exposición.

La experiencia contribuyó al desarrollo de habilidades técnicas aplicables a proyectos que requieren almacenamiento de información, servicios web y administración de infraestructura.

---

## 26. Referencias

### 26.1. Ubuntu

Canonical. (s. f.). *Ubuntu Server documentation*. https://documentation.ubuntu.com/server/

### 26.2. Docker

Docker, Inc. (s. f.). *Docker documentation*. https://docs.docker.com/

Docker, Inc. (s. f.). *Docker Compose documentation*. https://docs.docker.com/compose/

### 26.3. MongoDB

MongoDB, Inc. (s. f.). *MongoDB manual*. https://www.mongodb.com/docs/manual/

MongoDB, Inc. (s. f.). *MongoDB Database Tools*. https://www.mongodb.com/docs/database-tools/

### 26.4. Mongo Express

Mongo Express. (s. f.). *Mongo Express*. https://github.com/mongo-express/mongo-express

### 26.5. GraphQL

GraphQL Foundation. (s. f.). *GraphQL documentation*. https://graphql.org/learn/

### 26.6. Node.js y Express

OpenJS Foundation. (s. f.). *Node.js documentation*. https://nodejs.org/docs/latest/api/

Express.js. (s. f.). *Express documentation*. https://expressjs.com/

### 26.7. Nginx

Nginx. (s. f.). *Nginx documentation*. https://nginx.org/en/docs/

### 26.8. Let's Encrypt y Certbot

Let's Encrypt. (s. f.). *Documentation*. https://letsencrypt.org/docs/

Electronic Frontier Foundation. (s. f.). *Certbot documentation*. https://certbot.eff.org/docs/

### 26.9. UFW

Canonical. (s. f.). *UFW documentation*. https://help.ubuntu.com/community/UFW

---

## 27. Anexos

### 27.1. Archivos principales

- `README.md`
- `.gitignore`
- `.env.example`
- `docker-compose.yml`
- `init.sql`
- `docs/manual.md`
- `docs/auditoria.md`
- `docs/guia_capturas.md`
- `docs/seguridad.md`
- `docs/respaldos.md`
- `docs/postgresql.md`
- `mongodb/README.md`
- `mongodb/usuarios_y_roles.md`
- `mongodb/esquemas.md`
- `mongodb/datos.md`
- `mongodb/indices.md`
- `mongodb/vistas.md`
- `mongodb/pruebas_crud.md`
- `mongodb/init/01-init.js`
- `graphql/README.md`
- `graphql/consultas.md`
- `graphql/mutaciones.md`
- `graphql/evidencias.md`
- `graphql/Dockerfile`
- `graphql/package.json`
- `graphql/src/server.js`

### 27.2. Comandos de verificación rápida

**Terminal:** Ubuntu (SSH)

```bash
sudo docker ps --filter "name=natalia-nosql"
sudo docker compose --project-directory /ruta/al/proyecto ps
curl http://127.0.0.1:4000/health
sudo nginx -t
sudo ufw status verbose
```

**Terminal:** PowerShell

```powershell
curl.exe -I https://mongo240537.148-113-247-81.sslip.io/db/db_test/
curl.exe -I https://graphql240537.148-113-247-81.sslip.io/health
```

### 27.3. Evidencias

Las evidencias se organizan en:

```text
evidencias/
├── docker/
├── mongodb/
├── mongo-express/
├── graphql/
├── seguridad/
├── auditoria/
└── respaldos/
```

La guía para capturar evidencias faltantes está en [guia_capturas.md](./guia_capturas.md).

### 27.4. Cierre

El presente manual reúne los procedimientos de configuración, implementación, administración, respaldo, restauración, auditoría y verificación de MongoDB, Mongo Express y GraphQL mediante Docker en un VPS Ubuntu.

Las evidencias complementan la documentación técnica y permiten comprobar los resultados obtenidos durante la práctica. Las credenciales deben mantenerse protegidas y fuera del repositorio.
