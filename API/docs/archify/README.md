# Archify ? Unidad 3

## Estado
- Candidato fuente disponible: `arquitectura-u3.json` (tipo `architecture`, `quality_profile: showcase`).
- Entrega pendiente registrada: `arquitectura-u3.delivery-pending.json` (bloqueo previo por permisos en OneDrive/`$Recycle.Bin`).

## Finalizaci?n (ejecutar desde `API/`)

```powershell
node "C:\Users\Yazmin Ariana\.agents\skills\archify\bin\archify.mjs" validate architecture docs/archify/arquitectura-u3.json --quality showcase --json
node "C:\Users\Yazmin Ariana\.agents\skills\archify\bin\archify.mjs" finalize architecture docs/archify/arquitectura-u3.json docs/archify/arquitectura-u3.html --quality showcase --json
```

Si el sandbox de OneDrive bloquea escritura fuera de API, usar carpeta temporal de salida y copiar el HTML/recibo a `docs/archify/`.

## Artefactos objetivo
- `arquitectura-u3.json` (fuente)
- `arquitectura-u3.html` (exportación interactiva)
- recibo de finalize (`*.finalize-summary.json` o el generado por CLI)

## Candidatos adicionales recomendados (mismo flujo)
- Modelo relacional (ERD): `modelo-relacional-u3.json` / `.html`
- Flujo JWT: `flujo-jwt.json`
- Integración híbrida: `integracion-hibrida.json`
- Auditoría correlacionada: `auditoria.json`

> No se declara exportación Archify como completada hasta que exista el HTML/recibo de salida.
