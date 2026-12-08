"use strict";

const { Sequelize } = require("sequelize");
const config = require("../config/env");

/**
 * Sequelize se usa como capa de conexión y consulta parametrizada.
 * Los repositorios emplean SQL explícito para cubrir las 25 tablas y evitar
 * asignación masiva; todas las variables viajan como replacements.
 */
const sequelize = new Sequelize(config.databaseUrl, {
  dialect: "postgres",
  logging: false,
  pool: { max: 15, min: 0, acquire: 30000, idle: 10000 },
  define: {
    freezeTableName: true,
    underscored: true,
    timestamps: false
  }
});

async function query(sql, replacements = {}, transaction = null) {
  const [rows] = await sequelize.query(sql, { replacements, transaction });
  return rows;
}

async function testConnection() {
  await sequelize.authenticate();
  const rows = await query("SELECT current_database() AS database, version() AS version");
  return rows[0];
}

async function setContext(transaction, { actorId, actorRole, requestId, clientIp }) {
  await sequelize.query(
    `SELECT set_config('app.actor_id', :actor, true),
            set_config('app.actor_role', :role, true),
            set_config('app.request_id', :request, true),
            set_config('app.client_ip', :ip, true)`,
    {
      replacements: {
        actor: actorId == null ? "" : String(actorId),
        role: actorRole || "not_registered",
        request: requestId || "",
        ip: clientIp && clientIp.includes(":") === false ? clientIp : ""
      },
      transaction
    }
  );
}

async function withContext(context, callback) {
  return sequelize.transaction(async (transaction) => {
    await setContext(transaction, context);
    return callback(transaction);
  });
}

async function close() {
  await sequelize.close();
}

module.exports = { sequelize, query, testConnection, setContext, withContext, close };
