# Nginx U3

- `nginx-u3-sslip.conf` conserva el virtual host del dominio anterior de U3.
- Para usar `xicode.site/api240537` se necesita un certificado válido para `xicode.site` y una regla autorizada de proxy inverso por subruta. La configuración actual del VPS no se pudo inspeccionar en esta sesión: la huella SSH no se obtuvo por red y el propietario del dominio no está identificado documentalmente.
- No copies la plantilla anterior como si fuera una configuración de subruta. Nginx debe quitar o preservar el prefijo según las rutas reales del servidor, Swagger y GraphQL, y probarse externamente.
