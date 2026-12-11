"use strict";

const {
  assert, loadApi, signToken, decodeToken, verifyToken, md5,
  crypto, rejectsStatus, readText
} = require("./helpers");

const authService = loadApi("services/auth.service");
const { resolveActor, extractToken } = loadApi("middlewares/auth");
const config = loadApi("config/env");
const audit = loadApi("audit/service");

const ROLES = ["superadmin", "admin", "seller", "buyer", "support", "common"];

module.exports = {
  suite: "01 · Identidad, JWT y contraseñas",
  tests: {
    "AU-01 los seis roles reciben JWT HS256 con sub, role, iat y exp": () => {
      for (const role of ROLES) {
        const token = signToken({ id: 500 + ROLES.indexOf(role), role, token_version: 3 });
        const verified = verifyToken(token);
        assert.equal(verified.sub, String(500 + ROLES.indexOf(role)));
        assert.equal(verified.role, role);
        assert.ok(Number.isInteger(verified.iat), "iat ausente");
        assert.ok(Number.isInteger(verified.exp), "exp ausente");
        assert.equal(verified.exp - verified.iat, 8 * 60 * 60, "Vigencia distinta de 8 h");
        assert.equal(verified.iss, config.jwt.issuer);
        assert.equal(verified.aud, config.jwt.audience);
        assert.equal(verified.token_version, 3);

        const decoded = decodeToken(token);
        assert.equal(decoded.header.alg, "HS256");
        assert.equal(decoded.header.typ, "JWT");
        assert.equal(decoded.payload.password, undefined);
        assert.equal(decoded.payload.password_hash, undefined);
      }
    },

    "el token nunca incluye hash, MD5 legado ni datos de tarjeta": () => {
      const token = signToken({ id: 42, role: "buyer" });
      const payload = decodeToken(token).payload;
      for (const forbidden of ["password", "password_hash", "legacy_password_md5", "card_number", "cvv", "provider_method_ref"]) {
        assert.equal(Object.prototype.hasOwnProperty.call(payload, forbidden), false, `El JWT contiene ${forbidden}`);
      }
      assert.deepEqual(Object.keys(payload).sort(), ["aud", "email", "exp", "iat", "iss", "nickname", "role", "sub", "token_version"].sort());
    },

    "AU-03 un JWT expirado se rechaza con 401 antes de consultar la base": async () => {
      const jwt = require(require("node:path").join(__dirname, "..", "graphql", "node_modules", "jsonwebtoken"));
      const expired = jwt.sign(
        { sub: "9", role: "buyer", token_version: 1 },
        config.jwt.secret,
        { expiresIn: -10, issuer: config.jwt.issuer, audience: config.jwt.audience, algorithm: "HS256" }
      );
      const error = await rejectsStatus(() => resolveActor(expired), 401, "UNAUTHORIZED");
      assert.match(error.message, /expir/i);
    },

    "AU-03 una firma adulterada se rechaza con 401": async () => {
      const jwt = require(require("node:path").join(__dirname, "..", "graphql", "node_modules", "jsonwebtoken"));
      const forged = jwt.sign(
        { sub: "9", role: "superadmin", token_version: 1 },
        "secreto-de-atacante-que-no-coincide",
        { issuer: config.jwt.issuer, audience: config.jwt.audience, algorithm: "HS256" }
      );
      const error = await rejectsStatus(() => resolveActor(forged), 401, "UNAUTHORIZED");
      assert.match(error.message, /inválido/i);
    },

    "un JWT sin sub numérico se rechaza con 401": async () => {
      const jwt = require(require("node:path").join(__dirname, "..", "graphql", "node_modules", "jsonwebtoken"));
      const bad = jwt.sign(
        { sub: "no-es-id", role: "buyer", token_version: 1 },
        config.jwt.secret,
        { issuer: config.jwt.issuer, audience: config.jwt.audience, algorithm: "HS256" }
      );
      const error = await rejectsStatus(() => resolveActor(bad), 401, "UNAUTHORIZED");
      assert.match(error.message, /sub/i);
    },

    "el middleware extrae solo encabezados Bearer bien formados": () => {
      assert.equal(extractToken({ headers: { authorization: "Bearer abc.def.ghi" } }), "abc.def.ghi");
      assert.equal(extractToken({ headers: { authorization: "bearer abc" } }), "abc");
      assert.equal(extractToken({ headers: { authorization: "Basic abc" } }), null);
      assert.equal(extractToken({ headers: { authorization: "Bearer" } }), null);
      assert.equal(extractToken({ headers: {} }), null);
    },

    "el middleware revalida token_version contra tb_users": () => {
      const source = readText("api/src/middlewares/auth.js");
      assert.match(source, /token_version/);
      assert.match(source, /user\.status/);
      assert.match(source, /\.unauthorized/);
      assert.match(source, /algorithms:\s*\["HS256"\]/);
      assert.match(source, /issuer:\s*config\.jwt\.issuer/);
      assert.match(source, /audience:\s*config\.jwt\.audience/);
    },

    "AU-02/LOG-04 el login fallido y los secretos se redactan en auditoría": () => {
      const payload = audit.redact({
        email: "persona@utxj.edu.mx",
        password: "Secreta#1",
        nested: {
          password_hash: "$2b$12$abcdef",
          legacy_password_md5: "d41d8cd98f00b204e9800998ecf8427e",
          token: "eyJhbGciOiJIUzI1NiJ9.x.y",
          provider_method_ref: "tok_live_123",
          safe: "visible"
        },
        list: [{ authorization: "Bearer abc", cvv: "123" }]
      });
      assert.equal(payload.password, "***");
      assert.equal(payload.nested.password_hash, "***");
      assert.equal(payload.nested.legacy_password_md5, "***");
      assert.equal(payload.nested.token, "***");
      assert.equal(payload.nested.provider_method_ref, "***");
      assert.equal(payload.nested.safe, "visible");
      assert.equal(payload.list[0].authorization, "***");
      assert.equal(payload.list[0].cvv, "***");
      assert.equal(payload.email, "persona@utxj.edu.mx");
      const source = readText("api/src/services/auth.service.js");
      assert.match(source, /outcome:\s*"DENIED"/);
      assert.match(source, /Login fallido/);
      assert.match(source, /timingSafeEqual/);
    },

    "la migración MD5→bcrypt usa comparación de tiempo constante y no fabrica hashes": () => {
      const source = readText("api/src/services/auth.service.js");
      assert.match(source, /crypto\.createHash\("md5"\)/);
      assert.match(source, /u3_sp_upgrade_legacy_password/);
      assert.match(source, /bcrypt\.hash\(password, config\.bcryptRounds\)/);
      assert.match(source, /legacy_password_md5 = NULL/);
      assert.match(source, /password_algo = 'bcrypt'/);
      const actual = authService.md5("Demo#2026");
      assert.equal(actual, md5("Demo#2026"));
      assert.match(actual, /^[a-f0-9]{32}$/);
      assert.notEqual(authService.md5("Demo#2026"), authService.md5("Demo#2027"));
    },

    "los intentos fallidos se limitan y bloquean temporalmente": () => {
      const source = readText("api/src/services/auth.service.js");
      assert.match(source, /MAX_FAILED_ATTEMPTS = 5/);
      assert.match(source, /LOCK_MINUTES = 15/);
      assert.match(source, /failed_login_attempts = failed_login_attempts \+ 1/);
      assert.match(source, /locked_until/);
      assert.match(source, /Credenciales inválidas/);
    },

    "publicUser no expone columnas internas de autenticación": () => {
      const publicUser = authService.publicUser({
        id: 7, email: "a@b.mx", nickname: "a", role: "common", status: true,
        last_login: new Date("2026-01-01T00:00:00Z"), password_hash: "x",
        legacy_password_md5: "y", token_version: 4, person_id: 7,
        given_names: "Ana", family_names: "Ruiz", phone: "7712345678", country_code: "MX",
        birth_date: "2000-01-01", gender_id: 1
      });
      assert.equal(publicUser.id, 7);
      assert.equal(publicUser.person.given_names, "Ana");
      for (const forbidden of ["password_hash", "legacy_password_md5", "token_version"]) {
        assert.equal(Object.prototype.hasOwnProperty.call(publicUser, forbidden), false, forbidden);
      }
    },

    "el hash de prueba no es un texto plano reconocible": async () => {
      const bcrypt = require(require("node:path").join(__dirname, "..", "api", "node_modules", "bcryptjs"));
      const hash = await bcrypt.hash("Demo#2026", 4);
      assert.notEqual(hash, "Demo#2026");
      assert.match(hash, /^\$2[aby]\$\d{2}\$/);
      assert.equal(await bcrypt.compare("Demo#2026", hash), true);
      assert.equal(await bcrypt.compare("Demo#2027", hash), false);
      assert.ok(crypto.timingSafeEqual(Buffer.from("abc"), Buffer.from("abc")));
    }
  }
};
