# Usuarios y roles

## Usuarios de MongoDB

| Usuario | Base de autenticación | Rol |
|---|---|---|
| `admin_nosql` | `admin` | `root` |
| `marco.ramirez` | `admin` | `root` |
| `app_web` | `db_test` | `readWrite` |
| `app_movil` | `db_test` | `readWrite` |
| `usuario_consulta` | `db_test` | `rol_consulta` |
| `evaluador_lectura` | `db_test` | `read` y `rol_lectura_system_views` |

## Usuarios web de Nginx

Estos usuarios protegen la interfaz de Mongo Express publicada en
`https://xicode.site/express/db/db_test/`. La autenticación se aplica en Nginx
con Basic Auth sobre el archivo `/etc/nginx/htpasswd-xicode-nosql`
(propiedad `root:www-data`, permisos `640`).

| Usuario | Perfil | Acceso |
|---|---|---|
| `natalia.carrasco` | superadmin | Interfaz de Mongo Express |
| `marco.ramirez` | admin | Interfaz de Mongo Express |

- El contenedor de Mongo Express arranca con `ME_CONFIG_BASICAUTH=false` para no
  solicitar un segundo inicio de sesión: el único punto de autenticación es Nginx.
- Mongo Express se ejecuta en modo de solo lectura y con un usuario de MongoDB de
  solo lectura, por lo que ambos perfiles web comparten la misma capacidad de
  consulta dentro de la interfaz.
- El contenedor solo escucha en `127.0.0.1:8081`; no está expuesto directamente a
  Internet.
- No se incluyen contraseñas en este repositorio.
- Las entradas `evaluador240537` y `yazmin.esquivel` corresponden al despliegue
  anterior y no forman parte del archivo de usuarios actual.

## Principios aplicados

- Separación entre usuarios administrativos, de aplicación y de consulta.
- La API GraphQL utiliza un usuario con permisos de lectura y escritura sobre `db_test`.
- Mongo Express utiliza un usuario de solo lectura y permisos sobre las vistas del sistema.
- Los usuarios raíz se reservan para administración.
- La autenticación web se separa de las credenciales de base de datos.

## Pendientes

- Rotar todas las credenciales que hayan estado expuestas.
- Revisar los privilegios de `rol_consulta` y `rol_lectura_system_views` directamente en el entorno autorizado.
