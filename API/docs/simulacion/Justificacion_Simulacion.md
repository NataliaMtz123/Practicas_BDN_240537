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
