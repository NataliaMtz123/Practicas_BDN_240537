# Respaldos y recuperación — MongoDB `db_test`

**Proyecto:** Manual VPS — Bases de Datos NoSQL  
**Base de datos:** `db_test`  
**Servidor:** VPS Ubuntu 24.04 LTS  
**MongoDB:** 7.0.48  
**Fecha de referencia:** 2 de diciembre de 2026

---

## 1. Objetivo

Documentar el procedimiento de generación, verificación, restauración y conservación de respaldos de la base de datos `db_test`, utilizando `mongodump` y `mongorestore` en un entorno Docker aislado.

---

## 2. Respaldos documentados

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

---

## 3. Principios de seguridad

- No copiar respaldos reales al repositorio.
- Mantener permisos `600` en los archivos y `700` en el directorio.
- No imprimir cadenas de conexión ni contraseñas en terminales compartidas.
- Realizar restauraciones de prueba en un contenedor temporal aislado.
- No restaurar sobre producción sin autorización y sin respaldo previo.
- Verificar la huella SHA256 antes de restaurar.
- Conservar copias fuera del servidor cuando sea posible.
- Considerar cifrado para respaldos de largo plazo.

---

## 4. Generación del respaldo con mongodump

### 4.1. Preparación del directorio

**Terminal:** Ubuntu (SSH)

```bash
mkdir -p /home/ubuntu/backups_db
chmod 700 /home/ubuntu/backups_db
```

### 4.2. Variables de conexión

Definir la URI en una variable de entorno para evitar escribir credenciales en el historial:

```bash
read -rsp "URI de MongoDB: " MONGO_URI
echo
```

> La URI no debe mostrarse en la pantalla ni en capturas. Si se utiliza un archivo `.env`, cargarlo con las precauciones correspondientes y no imprimir su contenido.

### 4.3. Generación del archivo

```bash
mongodump \
  --uri="$MONGO_URI" \
  --db=db_test \
  --archive=/home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-2026-12-02.archive

chmod 600 /home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-2026-12-02.archive
```

### 4.4. Verificación de existencia y permisos

```bash
ls -l /home/ubuntu/backups_db/
```

Resultado esperado: archivo `.archive` con permisos `-rw-------` y tamaño aproximado de 60 KB para el respaldo final.

### 4.5. Verificación de tamaño

```bash
du -h /home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-2026-12-02.archive
```

---

## 5. Comprobación SHA256

### 5.1. Cálculo

```bash
sha256sum /home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-2026-12-02.archive
```

Resultado esperado:

```text
f8c583c592a9535769ba120012e43bd96b7f07fa8d668e60eb54bd6f0bd774de
```

### 5.2. Comparación con el valor documentado

Si el valor calculado no coincide con el documentado, el respaldo debe considerarse alterado o incompleto. En ese caso:

1. No restaurar.
2. Generar un nuevo respaldo.
3. Verificar nuevamente la huella.
4. Documentar la incidencia.

### 5.3. Registro de la huella

Guardar la huella en un archivo separado, con permisos restringidos:

```bash
sha256sum /home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-2026-12-02.archive \
  > /home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-2026-12-02.sha256
chmod 600 /home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-2026-12-02.sha256
```

---

## 6. Creación de un contenedor temporal aislado

### 6.1. Objetivo

Restaurar el respaldo en un entorno separado para verificar su integridad sin afectar la base de producción.

### 6.2. Creación del contenedor

**Terminal:** Ubuntu (SSH)

```bash
docker run -d \
  --name mongo-audit-temp \
  -p 127.0.0.1:27018:27017 \
  -v /home/ubuntu/backups_db:/backup:ro \
  -v mongo_audit_tmp:/data/db \
  mongo:7.0.48
```

Características:

- Nombre explícito `mongo-audit-temp`.
- Puerto publicado solo en `127.0.0.1:27018`.
- Respaldo montado en modo lectura.
- Volumen temporal separado `mongo_audit_tmp`.
- No utiliza la red de producción.

### 6.3. Verificación del contenedor

```bash
docker ps --filter "name=mongo-audit-temp"
docker logs --tail 30 mongo-audit-temp
```

---

## 7. Restauración con mongorestore

### 7.1. Restauración en una base separada

```bash
docker exec mongo-audit-temp mongorestore \
  --archive=/backup/BDN-Mongo-db_test-FINAL-2026-12-02.archive \
  --nsFrom='db_test.*' \
  --nsTo='db_test_restauracion.*'
```

La restauración se realiza en `db_test_restauracion`, no en `db_test`.

### 7.2. Verificación de errores

Revisar la salida del comando. El resultado esperado es la restauración de las colecciones y vistas sin errores.

### 7.3. Advertencia de compatibilidad

La restauración original presentó una advertencia de compatibilidad entre **MongoDB 8.0.34** (herramientas utilizadas) y **MongoDB 7.0.48** (servidor de destino). A pesar de la advertencia, los 44 documentos se recuperaron correctamente.

Se recomienda alinear las versiones de MongoDB Database Tools con la versión del servidor para evitar advertencias futuras.

---

## 8. Verificación de documentos

### 8.1. Conteo por colección

**Terminal:** Ubuntu (SSH)

```bash
docker exec -it mongo-audit-temp mongosh db_test_restauracion --eval '
  print("user_addresses: " + db.user_addresses.countDocuments({}));
  print("product_reviews: " + db.product_reviews.countDocuments({}));
  print("sending_tracking: " + db.sending_tracking.countDocuments({}));
'
```

Resultado esperado:

```text
user_addresses: 20
product_reviews: 11
sending_tracking: 13
```

Total: 44 documentos.

### 8.2. Conteo total

```bash
docker exec -it mongo-audit-temp mongosh db_test_restauracion --eval '
  print(
    db.user_addresses.countDocuments({}) +
    db.product_reviews.countDocuments({}) +
    db.sending_tracking.countDocuments({})
  )
'
```

Resultado esperado: `44`.

---

## 9. Verificación de vistas

### 9.1. Listado de vistas

```bash
docker exec -it mongo-audit-temp mongosh db_test_restauracion --eval '
  db.getCollectionInfos()
    .filter(c => c.type === "view")
    .forEach(c => print(c.name))
'
```

Resultado esperado: cinco vistas.

### 9.2. Conteo de resultados por vista

```bash
docker exec -it mongo-audit-temp mongosh db_test_restauracion --eval '
  const vistas = [
    "bdn240537_review_summary",
    "bdn240537_active_reviews",
    "bdn240537_shipment_summary",
    "bdn240537_active_addresses",
    "bdn240537_tracking_by_order"
  ];
  vistas.forEach(v => print(v + ": " + db.getCollection(v).countDocuments({})));
'
```

Resultado esperado durante la auditoría:

| Vista | Resultados |
|---|---:|
| `bdn240537_review_summary` | 11 |
| `bdn240537_active_reviews` | 11 |
| `bdn240537_shipment_summary` | 1 |
| `bdn240537_active_addresses` | 20 |
| `bdn240537_tracking_by_order` | 10 |

La vista `bdn240537_shipment_summary` reportó 13 envíos con estado `delivered`.

---

## 10. Comparación del contenido original y recuperado

### 10.1. Método

La comparación debe preservar los tipos BSON. Para ello se utiliza **JSON extendido de MongoDB (EJSON)**, ordenando los documentos por `_id`.

### 10.2. Exportación de referencia

**Terminal:** Ubuntu (SSH)

```bash
mkdir -p /home/ubuntu/auditoria_local
chmod 700 /home/ubuntu/auditoria_local

mongosh "$MONGO_URI" --quiet --eval '
  db.getSiblingDB("db_test").user_addresses
    .find({}).sort({_id: 1})
    .forEach(d => print(EJSON.stringify(d, { relaxed: false })))
' > /home/ubuntu/auditoria_local/user_addresses_original.ejson
```

Repetir para `product_reviews` y `sending_tracking`.

### 10.3. Exportación restaurada

```bash
docker exec -i mongo-audit-temp mongosh db_test_restauracion --quiet --eval '
  db.user_addresses
    .find({}).sort({_id: 1})
    .forEach(d => print(EJSON.stringify(d, { relaxed: false })))
' > /home/ubuntu/auditoria_local/user_addresses_restaurado.ejson
```

Repetir para las otras colecciones.

### 10.4. Comparación

```bash
diff -u \
  /home/ubuntu/auditoria_local/user_addresses_original.ejson \
  /home/ubuntu/auditoria_local/user_addresses_restaurado.ejson
```

Resultado esperado: sin diferencias.

### 10.5. Resultados verificados

| Colección | Originales | Recuperados | Idénticos | Diferentes | Perdidos | Adicionales |
|---|---:|---:|---:|---:|---:|---:|
| `user_addresses` | 20 | 20 | 20 | 0 | 0 | 0 |
| `product_reviews` | 11 | 11 | 11 | 0 | 0 | 0 |
| `sending_tracking` | 13 | 13 | 13 | 0 | 0 | 0 |
| **Total** | **44** | **44** | **44** | **0** | **0** | **0** |

Coincidencia: 100 %.

### 10.6. Protección de archivos de comparación

Los archivos `.ejson` pueden contener datos reales. Deben:

- Mantenerse fuera del repositorio.
- Tener permisos `600`.
- Eliminarse después de la verificación, o conservarse en una ubicación segura.
- Estar cubiertos por `.gitignore` si se generan dentro del proyecto.

---

## 11. Eliminación controlada del contenedor temporal

### 11.1. Detener y eliminar el contenedor

```bash
docker rm -f mongo-audit-temp
```

### 11.2. Eliminar el volumen temporal

```bash
docker volume rm mongo_audit_tmp
```

### 11.3. Verificación

```bash
docker ps -a --filter "name=mongo-audit-temp"
docker volume ls --filter "name=mongo_audit_tmp"
```

Resultado esperado: sin contenedor ni volumen temporal.

### 11.4. Limpieza de archivos temporales

```bash
rm -f /home/ubuntu/auditoria_local/*.ejson
```

> Verificar dos veces la ruta antes de ejecutar `rm`. No eliminar respaldos permanentes.

---

## 12. Conservación de respaldos permanentes

- Ubicación: `/home/ubuntu/backups_db/`.
- Permisos del directorio: `700`.
- Permisos de archivos: `600`.
- Conservar el respaldo anterior y el final.
- Verificar SHA256 periódicamente.
- Mantener una copia externa cifrada cuando sea posible.
- No copiar respaldos reales al repositorio.
- Documentar fecha, tamaño, permisos y huella.

---

## 13. Alcance del respaldo

El respaldo de `db_test` incluye las colecciones y vistas de la base, pero **no incluye necesariamente**:

- Todos los usuarios y roles del servidor.
- Configuraciones de autenticación.
- Configuración de Nginx.
- Certificados TLS.
- Reglas de firewall.
- Variables de entorno.
- Configuración de Docker Compose.
- Datos de otras bases de datos.

Por ello, se recomienda mantener documentación separada y respaldos específicos para usuarios, roles y configuraciones.

---

## 14. Lista de verificación

- [ ] Respaldo generado con `mongodump`.
- [ ] Archivo con permisos `600`.
- [ ] Directorio con permisos `700`.
- [ ] SHA256 calculado y coincidente.
- [ ] Contenedor temporal creado en `127.0.0.1:27018`.
- [ ] Respaldo montado en modo lectura.
- [ ] Restauración en base separada.
- [ ] 20 documentos en `user_addresses`.
- [ ] 11 documentos en `product_reviews`.
- [ ] 13 documentos en `sending_tracking`.
- [ ] 44 documentos totales.
- [ ] 5 vistas verificadas.
- [ ] Comparación EJSON sin diferencias.
- [ ] Contenedor temporal eliminado.
- [ ] Volumen temporal eliminado.
- [ ] Archivos temporales de comparación eliminados.
- [ ] Respaldos permanentes conservados.
- [ ] Ningún respaldo copiado al repositorio.

---

## 15. Conclusión

El procedimiento permitió generar y verificar respaldos de `db_test`, restaurar el respaldo final en un contenedor temporal aislado y confirmar la recuperación de 44 documentos y cinco vistas con cero errores y 100 % de coincidencia en las comparaciones realizadas.

La advertencia de compatibilidad entre MongoDB 8.0.34 y 7.0.48 no impidió la recuperación, pero debe considerarse para futuras operaciones. Los respaldos permanentes se conservaron con permisos restringidos y no se copiaron al repositorio.

---

## 16. Respaldo de PostgreSQL

El módulo PostgreSQL agregado al repositorio puede respaldarse con `pg_dump`:

```bash
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > postgres_ecommerce.dump
sha256sum postgres_ecommerce.dump
```

Restauración en un entorno autorizado:

```bash
docker compose exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists' < postgres_ecommerce.dump
```

El archivo `.dump` está excluido por `.gitignore`. No restaurar sobre producción sin autorización y sin un respaldo previo.
