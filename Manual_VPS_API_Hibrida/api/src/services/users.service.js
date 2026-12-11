"use strict";

const bcrypt = require("bcryptjs");
const config = require("../config/env");
const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { pageParams, paged, sortParams, boolValue } = require("../utils/http");
const { stripHidden } = require("../config/resources");

const ADMIN_ROLES = ["superadmin", "admin"];

function assertMayManage(actor, targetRole, nextRole = targetRole) {
  if (actor.role === "superadmin") return;
  if (actor.role !== "admin") throw errors.forbidden();
  if (["superadmin", "admin"].includes(targetRole)) throw errors.forbidden();
  if (["superadmin", "admin"].includes(nextRole)) throw errors.forbidden();
}

async function list(queryParams, actor) {
  const { page, limit, offset } = pageParams(queryParams, config.maxPageSize);
  const replacements = {};
  const clauses = [];
  if (queryParams.q) {
    replacements.q = `%${String(queryParams.q).slice(0, 100)}%`;
    clauses.push("(email ILIKE :q OR nickname ILIKE :q)");
  }
  if (queryParams.role) {
    replacements.role = queryParams.role;
    clauses.push("role = :role");
  }
  if (queryParams.status !== undefined) {
    replacements.status = boolValue(queryParams.status);
    clauses.push("status = :status");
  }
  if (actor.role === "admin") {
    clauses.push("role NOT IN ('superadmin')");
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const sort = sortParams(queryParams, ["id", "email", "nickname", "role", "creation_date", "last_login"], {
    column: "creation_date", order: "desc"
  });

  const totalRows = await query(`SELECT count(*)::int AS total FROM tb_users ${where}`, replacements);
  replacements.limitValue = limit;
  replacements.offsetValue = offset;
  const rows = await query(
    `SELECT id, email, nickname, role, status, last_login, role_changed_at, creation_date, last_update
       FROM tb_users
       ${where}
      ORDER BY ${sort.column} ${sort.order.toUpperCase()}, id DESC
      LIMIT :limitValue OFFSET :offsetValue`,
    replacements
  );
  return paged(rows.map(stripHidden), totalRows[0].total, { page, limit });
}

async function getById(id, actor) {
  const rows = await query(
    `SELECT u.id, u.email, u.nickname, u.role, u.status, u.last_login,
            u.role_changed_at, u.creation_date, u.last_update,
            p.person_id, p.title, p.given_names, p.family_names, p.birth_date,
            p.gender_id, p.phone, p.country_code, p.status AS person_status
       FROM tb_users u
       LEFT JOIN tb_people p ON p.user_id = u.id
      WHERE u.id = :id`,
    { id }
  );
  if (!rows.length) throw errors.notFound("Usuario no encontrado");
  const row = rows[0];
  if (actor.role === "admin" && row.role === "superadmin") throw errors.notFound("Usuario no encontrado");
  return {
    ...stripHidden(row),
    person: row.person_id ? {
      person_id: row.person_id, title: row.title, given_names: row.given_names,
      family_names: row.family_names, birth_date: row.birth_date,
      gender_id: row.gender_id, phone: row.phone, country_code: row.country_code,
      status: row.person_status
    } : null
  };
}

async function create(data, actor, context) {
  assertMayManage(actor, "common", data.role);
  const hash = await bcrypt.hash(data.password, config.bcryptRounds);
  try {
    const id = await withContext(
      { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
      async (transaction) => {
        await query(
          `CALL sp_registrar_usuario(
             :email, :nickname, :hash, :role,
             :given_names, :family_names, :phone, :country_code, NULL
           )`,
          {
            email: data.email,
            nickname: data.nickname,
            hash,
            role: data.role,
            given_names: data.given_names || null,
            family_names: data.family_names || null,
            phone: data.phone || null,
            country_code: data.country_code || "MX"
          },
          transaction
        );
        const rows = await query("SELECT id FROM tb_users WHERE email = :email", { email: data.email.toLowerCase() }, transaction);
        if (data.status === false) {
          await query("UPDATE tb_users SET status = false WHERE id = :id", { id: rows[0].id }, transaction);
        }
        return rows[0].id;
      }
    );
    return await getById(id, actor);
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError" || error.parent?.code === "23505") {
      throw errors.conflict("El correo o nickname ya está registrado");
    }
    throw error;
  }
}

async function update(id, data, actor, context, { ownProfile = false } = {}) {
  const current = await getById(id, actor);
  if (!ownProfile) assertMayManage(actor, current.role, data.role || current.role);
  if (data.role && !ADMIN_ROLES.includes(actor.role)) throw errors.forbidden("Solo un administrador cambia roles");

  const userSets = [];
  const replacements = { id };
  let n = 0;
  const add = (column, value) => {
    replacements[`s${n}`] = value;
    userSets.push(`${column} = :s${n}`);
    n++;
  };

  if (data.nickname !== undefined) add("nickname", data.nickname);
  if (data.status !== undefined) {
    if (data.status === false && id === actor.id) throw errors.badRequest("No puede desactivar su propia cuenta");
    add("status", data.status);
  }
  if (data.role !== undefined && data.role !== current.role) {
    if (!ADMIN_ROLES.includes(actor.role)) throw errors.forbidden();
    add("role", data.role);
    add("role_changed_at", new Date());
    userSets.push("token_version = token_version + 1");
  }
  if (data.password) {
    add("password_hash", await bcrypt.hash(data.password, config.bcryptRounds));
    add("legacy_password_md5", null);
    add("password_algo", "bcrypt");
    userSets.push("token_version = token_version + 1");
  }

  const personSets = [];
  const personMap = {
    given_names: "given_names", family_names: "family_names",
    phone: "phone", country_code: "country_code"
  };
  for (const [key, column] of Object.entries(personMap)) {
    if (data[key] !== undefined) {
      replacements[`p_${key}`] = data[key];
      personSets.push(`${column} = :p_${key}`);
    }
  }

  await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      if (userSets.length) {
        await query(`UPDATE tb_users SET ${userSets.join(", ")}, last_update = now() WHERE id = :id`, replacements, transaction);
      }
      if (personSets.length) {
        const existing = await query("SELECT person_id FROM tb_people WHERE user_id = :id", { id }, transaction);
        if (existing.length) {
          await query(`UPDATE tb_people SET ${personSets.join(", ")}, last_update = now() WHERE user_id = :id`, replacements, transaction);
        } else if (data.given_names) {
          await query(
            `INSERT INTO tb_people (user_id, given_names, family_names, phone, country_code)
             VALUES (:id, :given_names, :family_names, :phone, :country_code)`,
            {
              id,
              given_names: data.given_names,
              family_names: data.family_names || null,
              phone: data.phone || null,
              country_code: data.country_code || "MX"
            },
            transaction
          );
        }
      }
    }
  );

  return getById(id, actor);
}

async function deactivate(id, actor, context) {
  const current = await getById(id, actor);
  assertMayManage(actor, current.role);
  if (id === actor.id) throw errors.badRequest("No puede desactivar su propia cuenta");
  await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tb_users
          SET status = false, token_version = token_version + 1, last_update = now()
        WHERE id = :id`,
      { id },
      transaction
    )
  );
  return { id, deleted: true, mode: "soft_delete" };
}

async function stats(id) {
  const rows = await query(
    `SELECT
       (SELECT count(*)::int FROM tb_orders WHERE user_id = :id) AS orders,
       (SELECT count(*)::int FROM tbd_products_users_providers WHERE user_id = :id) AS products_as_seller,
       (SELECT count(*)::int FROM tb_user_addresses WHERE user_id = :id AND status) AS sql_addresses,
       (SELECT COALESCE(sum(total_cost), 0) FROM tb_orders WHERE user_id = :id AND status_string <> 'Canceled') AS total_spent`,
    { id }
  );
  return rows[0];
}

function updateOwnProfile(actor, data, context) {
  const { nickname, given_names, family_names, phone, country_code } = data;
  return update(actor.id, { nickname, given_names, family_names, phone, country_code }, actor, context, { ownProfile: true });
}

module.exports = { list, getById, create, update, updateOwnProfile, deactivate, stats, assertMayManage };
