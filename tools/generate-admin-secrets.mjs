import crypto from "node:crypto";

const password = crypto.randomBytes(15).toString("base64url");
const salt = crypto.randomBytes(18);
const secret = crypto.randomBytes(32).toString("base64url");
const hash = crypto
  .pbkdf2Sync(password, salt, 100000, 32, "sha256")
  .toString("base64url");

console.log(JSON.stringify({
  password,
  ADMIN_PASSWORD_SALT: salt.toString("base64url"),
  ADMIN_PASSWORD_HASH: hash,
  SESSION_SECRET: secret,
  ANALYTICS_SALT: crypto.randomBytes(32).toString("base64url"),
}, null, 2));
