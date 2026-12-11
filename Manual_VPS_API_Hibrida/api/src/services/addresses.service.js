"use strict";

const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { resources } = require("../config/resources");
const repository = require("../repositories/base.repository");
const { assertSelfOrElevated, isElevated } = require("./access");

const config = resources.addresses;

async function assertAddressOwner(actor, address) {
  if (!actor) throw errors.unauthorized();
  if (Number(address.user_id) === Number(actor.id)) return;
  if (!isElevated(actor)) throw errors.forbidden("El domicilio pertenece a otro usuario");
}

async function list(userId, actor, queryParams = {}) {
  assertSelfOrElevated(actor, userId);
  const result = await repository.list(config, { ...queryParams, user_id: userId });
  return result;
}

async function getById(userId, id, actor, { includeInactive = false } = {}) {
  assertSelfOrElevated(actor, userId);
  const row = await repository.findById(config, id, { includeInactive });
  if (!row || Number(row.user_id) !== Number(userId)) throw errors.notFound("Domicilio no encontrado");
  const components = await query(
    "SELECT * FROM tbd_address_components WHERE address_id = :id ORDER BY id",
    { id }
  );
  return { ...row, components };
}

async function create(userId, data, actor, context) {
  assertSelfOrElevated(actor, userId);
  const user = await query("SELECT id FROM tb_users WHERE id = :userId AND status = true", { userId });
  if (!user.length) throw errors.notFound("Usuario no encontrado");

  const id = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      if (data.is_default) {
        await query("UPDATE tb_user_addresses SET is_default = false WHERE user_id = :userId", { userId }, transaction);
      }
      const rows = await query(
        `INSERT INTO tb_user_addresses
           (user_id, address_label, recipient_name, recipient_phone, delivery_instructions,
            latitude, longitude, is_default, status)
         VALUES (:userId, :label, :recipientName, :recipientPhone, :instructions,
                 :latitude, :longitude, COALESCE(:isDefault, false), true)
         RETURNING *`,
        {
          userId,
          label: data.address_label,
          recipientName: data.recipient_name ?? null,
          recipientPhone: data.recipient_phone ?? null,
          instructions: data.delivery_instructions ?? null,
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          isDefault: data.is_default
        },
        transaction
      );
      return rows[0].id;
    }
  );
  await context.audit?.({
    operation: "CREATE", resource: "addresses", recordId: id,
    description: `Domicilio SQL creado para el usuario ${userId}`, after: data
  });
  return getById(userId, id, actor);
}

async function update(userId, id, data, actor, context) {
  const current = await getById(userId, id, actor, { includeInactive: true });
  await assertAddressOwner(actor, current);
  const updated = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      if (data.is_default === true) {
        await query("UPDATE tb_user_addresses SET is_default = false WHERE user_id = :userId", { userId }, transaction);
      }
      const fields = [];
      const replacements = { id };
      let n = 0;
      for (const key of ["address_label", "recipient_name", "recipient_phone", "delivery_instructions", "latitude", "longitude", "is_default", "status"]) {
        if (data[key] !== undefined) {
          replacements[`v${n}`] = data[key];
          fields.push(`${key} = :v${n}`);
          n += 1;
        }
      }
      if (!fields.length) throw errors.badRequest("No hay campos para actualizar");
      const rows = await query(
        `UPDATE tb_user_addresses SET ${fields.join(", ")} WHERE id = :id RETURNING *`,
        replacements,
        transaction
      );
      return rows[0];
    }
  );
  await context.audit?.({
    operation: "UPDATE", resource: "addresses", recordId: id,
    description: `Domicilio SQL actualizado`, before: current, after: updated
  });
  return getById(userId, id, actor);
}

async function remove(userId, id, actor, context) {
  const current = await getById(userId, id, actor, { includeInactive: true });
  await assertAddressOwner(actor, current);
  const references = await query(
    `SELECT
       (SELECT count(*)::int FROM tb_shipments WHERE address_id = :id) AS shipments,
       (SELECT count(*)::int FROM tbd_address_components WHERE address_id = :id) AS components`,
    { id }
  );
  if (references[0].shipments > 0) {
    throw errors.conflict("El domicilio tiene envíos históricos; no puede eliminarse");
  }
  await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      "UPDATE tb_user_addresses SET status = false, is_default = false WHERE id = :id",
      { id },
      transaction
    )
  );
  await context.audit?.({
    operation: "DELETE", resource: "addresses", recordId: id,
    description: `Baja lógica de domicilio SQL`, before: current
  });
  return { id, deleted: true, mode: "soft_delete" };
}

module.exports = { list, getById, create, update, remove };
