# Inicializaci?n de MongoDB

Ejecuta `mongosh --file mongodb/init/01-init.js` desde la ra?z del proyecto, conectado con una cuenta administrativa autorizada. El script aplica las definiciones can?nicas de colecciones, validadores, ?ndices, vistas y roles t?cnicos. Las cuentas y credenciales se administran por separado. El ETL carga los datos desde PostgreSQL.

Este script se ejecuta manualmente. Antes de usarlo en una instalaci?n existente, revisa que ninguna cuenta de aplicaci?n tenga permisos amplios sobre `col_logs`. El ejercicio hist?rico `BD/db_test_240537.js` utiliza su propia base desechable.
