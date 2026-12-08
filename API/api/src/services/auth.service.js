"use strict";

const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../config/env");
const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { stripHidden } = require("../config/resources");

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

function md5(value) {
  return crypto.createHash("md5").update(value, "utf8").digest("hex");
}

function signToken(user) {
  return jwt.sign(
    {
      sub: String(user.id),
      role: user.role,
      token_version: Number(user.token_version),
      email: user.email,
      nickname: user.nickname
    },
    config.jwt.secret,
    {
      expiresIn: config.jwt.expiresIn,
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
      algorithm: "HS256"
    }
  );
}

async function findIdentity(identifier) {
  const rows = await query(
    `SELECT u.*, p.person_id, p.given_names, p.family_names, p.phone, p.country_code, p.birth_date, p.gender_id
       FROM tb_users u
       LEFT JOIN tb_people p ON p.user_id = u.id
      WHERE lower(u.email) = lower(:identifier)
         OR lower(u.nickname) = lower(:identifier)
      LIMIT 1`,
    { identifier }
  );
  return rows[0] || null;
}

async function registerFailedAttempt(user, reason) {
  const rows = await query(
    `UPDATE tb_users
        SET failed_login_attempts = failed_login_attempts + 1,
            locked_until = CASE WHEN failed_login_attempts + 1 >= :max
                                THEN now() + (:minutes || ' minutes')::interval
                                ELSE locked_until END,
            last_update = now()
      WHERE id = :id
      RETURNING failed_login_attempts, locked_until`,
    { id: user.id, max: MAX_FAILED_ATTEMPTS, minutes: LOCK_MINUTES }
  );
  return { ...rows[0], reason };
}

async function login(identifier, password, context = {}) {
  const user = await findIdentity(identifier);
  // Respuesta genérica para no revelar si el correo existe.
  if (!user) {
    await context.audit?.({ outcome: "DENIED", description: "Login con identidad inexistente" });
    throw errors.unauthorized("Credenciales inválidas");
  }
  if (!user.status) {
    await context.audit?.({ outcome: "DENIED", description: "Login de cuenta inactiva", actorId: user.id });
    throw errors.forbidden("La cuenta está inactiva");
  }
  if (user.locked_until && new Date(user.locked_until) > new Date()) {
    await context.audit?.({ outcome: "DENIED", description: "Login de cuenta bloqueada", actorId: user.id });
    throw errors.forbidden("La cuenta está bloqueada temporalmente");
  }

  let valid = false;
  let migrated = false;
  if (user.password_hash) {
    valid = await bcrypt.compare(password, user.password_hash);
  } else if (config.allowLegacyPasswordLogin && user.legacy_password_md5) {
    const candidate = Buffer.from(md5(password), "hex");
    const legacy = Buffer.from(user.legacy_password_md5, "hex");
    valid = candidate.length === legacy.length && crypto.timingSafeEqual(candidate, legacy);
    if (valid) {
      const newHash = await bcrypt.hash(password, config.bcryptRounds);
      await withContext(
        { actorId: user.id, actorRole: user.role, requestId: context.requestId, clientIp: context.ip },
        (transaction) => query("SELECT u3_sp_upgrade_legacy_password(:id, :hash)", { id: user.id, hash: newHash }, transaction)
      );
      migrated = true;
    }
  }

  if (!valid) {
    const attempt = await registerFailedAttempt(user);
    await context.audit?.({
      outcome: "DENIED",
      description: `Login fallido (${attempt.failed_login_attempts}/${MAX_FAILED_ATTEMPTS})`,
      actorId: user.id,
      actorRole: user.role
    });
    throw errors.unauthorized("Credenciales inválidas");
  }

  const rows = await query(
    `UPDATE tb_users
        SET failed_login_attempts = 0,
            locked_until = NULL,
            last_login = now(),
            last_update = now()
      WHERE id = :id
      RETURNING id, email, nickname, role, status, token_version, last_login`,
    { id: user.id }
  );
  const fresh = { ...rows[0], person_id: user.person_id, given_names: user.given_names, family_names: user.family_names };
  const token = signToken(fresh);
  await context.audit?.({
    outcome: "SUCCESS",
    operation: "AUTH",
    description: `Login exitoso${migrated ? " con migración MD5→bcrypt" : ""}`,
    actorId: fresh.id,
    actorRole: fresh.role,
    recordId: fresh.id
  });
  return { token, expiresIn: config.jwt.expiresIn, tokenType: "Bearer", migrated, user: publicUser(fresh) };
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    nickname: user.nickname,
    role: user.role,
    status: user.status,
    last_login: user.last_login,
    person: user.person_id ? {
      person_id: user.person_id,
      given_names: user.given_names,
      family_names: user.family_names,
      phone: user.phone,
      country_code: user.country_code,
      birth_date: user.birth_date,
      gender_id: user.gender_id
    } : null
  };
}

async function getProfile(userId) {
  const rows = await query(
    `SELECT u.id, u.email, u.nickname, u.role, u.status, u.last_login,
            u.role_changed_at, u.creation_date, u.last_update,
            p.person_id, p.title, p.given_names, p.family_names, p.birth_date,
            p.gender_id, p.phone, p.country_code, p.status AS person_status
       FROM tb_users u
       LEFT JOIN tb_people p ON p.user_id = u.id
      WHERE u.id = :id`,
    { id: userId }
  );
  if (!rows.length) throw errors.notFound("Usuario no encontrado");
  const row = rows[0];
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

async function register(data, context) {
  const hash = await bcrypt.hash(data.password, config.bcryptRounds);
  try {
    const result = await withContext(
      { actorId: null, actorRole: "not_registered", requestId: context.requestId, clientIp: context.ip },
      async (transaction) => {
        const rows = await query(
          `CALL sp_registrar_usuario(
             :email, :nickname, :hash, 'common',
             :given_names, :family_names, :phone, :country_code, NULL
           )`,
          {
            email: data.email,
            nickname: data.nickname,
            hash,
            given_names: data.given_names || null,
            family_names: data.family_names || null,
            phone: data.phone || null,
            country_code: data.country_code || "MX"
          },
          transaction
        );
        // El procedimiento devuelve el id en el último parámetro INOUT.
        const idRows = await query(
          "SELECT id FROM tb_users WHERE email = :email",
          { email: data.email.toLowerCase() },
          transaction
        );
        return idRows[0]?.id;
      }
    );
    const user = await getProfile(result);
    const token = signToken(await query("SELECT * FROM tb_users WHERE id = :id", { id: result }).then((r) => r[0]));
    await context.audit?.({
      outcome: "SUCCESS", operation: "CREATE", description: "Registro público de cuenta",
      actorId: result, actorRole: "common", recordId: result
    });
    return { user, token };
  } catch (error) {
    if (error.name === "SequelizeUniqueConstraintError" || error.parent?.code === "23505") {
      throw errors.conflict("El correo o nickname ya está registrado");
    }
    throw error;
  }
}

async function changePassword(actor, currentPassword, newPassword, context) {
  const rows = await query(
    `SELECT id, password_hash, legacy_password_md5 FROM tb_users WHERE id = :id`,
    { id: actor.id }
  );
  if (!rows.length) throw errors.notFound("Usuario no encontrado");
  const user = rows[0];

  let valid = false;
  if (user.password_hash) valid = await bcrypt.compare(currentPassword, user.password_hash);
  else if (config.allowLegacyPasswordLogin && user.legacy_password_md5) {
    const candidate = Buffer.from(md5(currentPassword), "hex");
    const legacy = Buffer.from(user.legacy_password_md5, "hex");
    valid = candidate.length === legacy.length && crypto.timingSafeEqual(candidate, legacy);
  }
  if (!valid) {
    await context.audit?.({
      outcome: "DENIED", operation: "AUTH", description: "Cambio de contraseña con credencial inválida",
      actorId: actor.id, actorRole: actor.role
    });
    throw errors.unauthorized("La contraseña actual no es correcta");
  }

  const hash = await bcrypt.hash(newPassword, config.bcryptRounds);
  const updated = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      const result = await query(
        `UPDATE tb_users
            SET password_hash = :hash,
                legacy_password_md5 = NULL,
                password_algo = 'bcrypt',
                token_version = token_version + 1,
                last_update = now()
          WHERE id = :id
          RETURNING id, email, nickname, role, token_version`,
        { id: actor.id, hash },
        transaction
      );
      return result[0];
    }
  );
  const token = signToken(updated);
  await context.audit?.({
    outcome: "SUCCESS", operation: "UPDATE", description: "Contraseña actualizada; JWT anteriores invalidados",
    actorId: actor.id, actorRole: actor.role, recordId: actor.id
  });
  return { token, user: stripHidden(updated) };
}

async function revokeTokens(actor, context) {
  await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tb_users SET token_version = token_version + 1, last_update = now() WHERE id = :id`,
      { id: actor.id },
      transaction
    )
  );
  await context.audit?.({
    outcome: "SUCCESS", operation: "AUTH", description: "Cierre de sesión: JWT invalidados",
    actorId: actor.id, actorRole: actor.role, recordId: actor.id
  });
}

module.exports = {
  login,
  register,
  getProfile,
  changePassword,
  revokeTokens,
  signToken,
  publicUser,
  findIdentity,
  md5
};
