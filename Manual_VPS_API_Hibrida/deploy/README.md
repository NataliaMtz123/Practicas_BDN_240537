# Despliegue U3

Esta carpeta reúne el material específico de publicación. `deploy/docker-compose.yml` agrega mediante `include` al manifiesto `../docker-compose.u3.yml`; la raíz también ofrece `docker-compose.yml`. Ambos fijan el proyecto `ecommerce-u3` y conservan los contextos, red externa y volumen persistente. Requieren Docker Compose v2.20 o posterior. El 11 de diciembre de 2026 ambos wrappers validaron en el VPS con Docker Compose v5.6.0 (`config --quiet`) y resolvieron exactamente `u3-postgres`, `u3-api` y `u3-graphql`. Solo se validaron; los servicios continuaron operándose con el manifiesto legado para evitar recreaciones innecesarias. El proyecto remoto está en `/home/ubuntu/ecommerce-u3-stage-20261208/codigo-u3-completo` y la huella SSH se cotejó con la referencia autorizada.

## Flujo

1. Mantener PostgreSQL y MongoDB preparados antes de iniciar REST y GraphQL.
2. Desde la raíz `API/`, preparar `.env` a partir de `.env.example`.
3. Ejecutar `scripts/despliegue/deploy_u3.sh` en Ubuntu o `scripts/despliegue/deploy_u3.ps1` en Windows.
4. En Compose v2.20+, comprobar `docker compose -f docker-compose.yml config` y `docker compose -f docker-compose.yml ps`. El manifiesto legado se puede consultar con `docker compose -f docker-compose.u3.yml ps`.
5. Instalar una configuración Nginx solo después de verificar dominio, certificado y virtual hosts existentes.

## Proxy inverso conservado

El host SSLIP anterior se conserva en [nginx/nginx-u3-sslip.conf](nginx/nginx-u3-sslip.conf). El 11 de diciembre se añadió el fragmento [nginx/xicode-api240537.locations.conf](nginx/xicode-api240537.locations.conf) al virtual host existente de `xicode.site`, sin cambiar el `root` ni la página principal. Nginx pasó `nginx -t`; TLS y las rutas nuevas se comprobaron mediante `curl` en el VPS. Se guardó una copia privada previa de la configuración activa en `/home/ubuntu/backups/xicode.site-pre-api240537-20261211.conf`.

El fragmento redirige `/api240537/` a Swagger, enruta `/api240537/graphql` al puerto local 4001 y elimina el prefijo antes de enviar las demás rutas al REST U3 en 3002. El puerto PostgreSQL y MongoDB no se publican por esta configuración. `API_PUBLIC_URL` del entorno remoto debe ser `https://xicode.site/api240537` para que Swagger Try it out utilice el servidor correcto.

No expongas PostgreSQL ni MongoDB a Internet. Antes de recargar Nginx, valida la configuración con `nginx -t`.
