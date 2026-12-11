# Pruebas de integración real (runtime)

La suite principal (`npm test`) no necesita motores ni red. Los arneses de esta
carpeta sí requieren un entorno autorizado y **nunca inventan evidencia**: si
falta configuración escriben `status: "pending"` y lo indican en consola.

Los resultados se guardan en `tests/.artifacts/` (ignorado por Git). No se
almacenan contraseñas, tokens completos ni cadenas de conexión.

## API desplegada

```powershell
$env:U3_BASE_URL = "https://api.ejemplo.mx"
$env:U3_EMAIL = "cuenta.real@dominio.mx"
$env:U3_PASSWORD = "<contraseña>"
npm run test:runtime
```

| Variable | Obligatoria | Uso |
| --- | --- | --- |
| `U3_BASE_URL` | Sí | URL de la API REST. Sin ella todo queda pendiente. |
| `U3_EMAIL` / `U3_PASSWORD` | Para AU/GQL/LOG/SIM | Credenciales reales de la semilla. |
| `U3_ALLOW_FAILED_LOGIN` | No | `true` habilita AU-02; consume un intento y puede bloquear la cuenta tras 5 fallos. |

Casos cubiertos cuando el entorno existe:

- `RT-HEALTH`: `/health` y `/openapi.json` reales.
- `AU-04`: catálogo público sin JWT y sin campos sensibles.
- `VAL-02`: identificador inválido responde 4xx.
- `AU-01`: login real; se decodifican `sub`, `role`, `iat`, `exp` sin guardar el token.
- `AU-03`: `/auth/me` con el JWT emitido.
- `AU-05`: RBAC real sobre `/users` según el rol.
- `LOG-01`: lectura de bitácoras solo para superadmin/admin/support.
- `SIM-05`: `dryRun` de simulación; 200 solo para superadmin y 403 para el resto.
- `AU-02`: opcional y explícito; contraseña incorrecta devuelve 401.

Salida con `--strict`: código 2 si algún caso queda pendiente, código 1 si algo
falla.

## Checklist del VPS

```powershell
$env:U3_VPS_URL = "https://api.ejemplo.mx"
$env:U3_VPS_AUTHORIZED = "true"
npm run test:vps
```

El checklist verifica por HTTPS el health, OpenAPI, Swagger UI y GraphQL
(`serviceInfo`). **No ejecuta SSH, docker ni `docker compose down -v`.** VPS-02
queda como paso manual para el operador y se registran los comandos seguros que
preservan volúmenes.

Sin `U3_VPS_URL` o sin `U3_VPS_AUTHORIZED=true`, el archivo
`vps-results.json` se marca como pendiente y no se presenta como evidencia.
