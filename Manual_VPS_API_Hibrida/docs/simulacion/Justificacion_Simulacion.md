# Justificación de simulación masiva (Fase F)


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

## Objetivo
Generar datos sint?ticos coherentes para validar carga, integridad y trazabilidad sin usar datos personales reales.

## Controles
- Acceso exclusivo `superadmin`.
- Límites configurables por entidad (`SIMULATION_MAX_*`).
- Lotes (`SIMULATION_BATCH_SIZE`) para evitar bloqueos.
- IDs obtenidos de secuencias SQL (`setval`/max id) para evitar colisiones.
- Semilla/parámetros y job (`tb_u3_simulation_jobs`) para trazabilidad.
- Contraseñas de usuarios simulados aleatorias por lote, no expuestas.

## Entidades cubiertas
Usuarios, personas, productos, categorías, pedidos/items, domicilios, reseñas y tracking de envíos.

## Coherencia
- FKs válidas (usuarios/productos/pedidos existentes).
- Estados y fechas consistentes.
- Totales de pedido recalculados por SQL/triggers.
- Tracking y reseñas referencian IDs SQL válidos.

## Resultado esperado
Conteos insertados, duración, errores y estado del job consultables por `/api/v1/simulation/jobs/{id}`.

## Evidencia de ejecución comprobada

La lectura remota de `tb_u3_simulation_jobs` confirmó un job `full` de prueba, `COMPLETED`, seed `240537`, con una unidad solicitada y generada por entidad; el pedido tuvo dos partidas y el job registró 434 ms. Su `job_id` y `request_id` se guardaron en [simulacion-volumen-prueba-20261209.json](../evidencias/validacion-u3/simulacion-volumen-prueba-20261209.json). La evidencia de casos SIM registra cantidades de 1 y un `dryRun` coordinado. Esto es una prueba funcional pequeña, no una carga masiva medida.

La ejecución representativa de volumen continúa pendiente: no se encontró una credencial `superadmin` autorizada en el checkout (`tests/.secrets` y `.env` ausentes). No se derivó una contraseña del VPS ni se ejecutó SQL para elevar permisos. Para terminar esta comprobación hace falta que un integrante facilite, por canal seguro e interactivo, el acceso temporal al actor `superadmin` de pruebas; la contraseña no debe copiarse al repositorio, a la bitácora ni a esta documentación. Hasta entonces la matriz F permanece pendiente de verificación masiva.
