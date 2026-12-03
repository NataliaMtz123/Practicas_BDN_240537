# Datos y respaldos

## Conteos auditados

| Colección | Documentos |
|---|---:|
| `user_addresses` | 20 |
| `product_reviews` | 11 |
| `sending_tracking` | 13 |
| **Total** | **44** |

Los 44 documentos fueron recuperados desde un respaldo y comparados contra el contenido original. La coincidencia reportada fue del 100 % en las comparaciones realizadas.

## Respaldos

| Archivo | Contenido | SHA256 |
|---|---|---|
| `db_test_before_update_2026-12-01.archive` | Respaldo previo a la actualización | No documentado en este archivo |
| `BDN-Mongo-db_test-FINAL-2026-12-02.archive` | Respaldo final verificado | `f8c583c592a9535769ba120012e43bd96b7f07fa8d668e60eb54bd6f0bd774de` |

Los respaldos se encuentran en `/home/ubuntu/backups_db/` en el VPS. No se copiaron datos reales a este repositorio.

## Consideraciones

- Los archivos `.archive`, `.bson`, `.dump` y `.backup` están excluidos mediante `.gitignore`.
- La restauración se realizó en un contenedor temporal aislado.
- Se detectó una advertencia de compatibilidad entre MongoDB Database Tools 8.0.34 y MongoDB Server 7.0.48.
- El procedimiento completo está en [`../docs/respaldos.md`](../docs/respaldos.md).
