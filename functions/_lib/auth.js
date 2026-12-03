const encoder = new TextEncoder();
const SESSION_COOKIE = "tm_admin";
const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

const toBase64Url = (bytes) => {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
};

const fromBase64Url = (value) => {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, "=");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
};

const sign = async (value, secret) => {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
};

const constantTimeEqual = (left, right) => {
  if (!left || !right || left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
};

export const hashPassword = async (password, salt) => {
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: fromBase64Url(salt),
      iterations: 100000,
      hash: "SHA-256",
    },
    keyMaterial,
    256,
  );
  return toBase64Url(new Uint8Array(bits));
};

export const getPasswordRecord = async (env) => {
  if (env.DB) {
    try {
      const stored = await env.DB.prepare(
        "SELECT password_salt, password_hash FROM admin_settings WHERE id = 1",
      ).first();
      if (stored?.password_salt && stored?.password_hash) {
        return {
          salt: stored.password_salt,
          hash: stored.password_hash,
        };
      }
    } catch {
      // Fall back to deployment secrets until the admin settings table is available.
    }
  }
  if (!env.ADMIN_PASSWORD_SALT || !env.ADMIN_PASSWORD_HASH) return null;
  return {
    salt: env.ADMIN_PASSWORD_SALT,
    hash: env.ADMIN_PASSWORD_HASH,
  };
};

export const verifyPassword = async (password, env) => {
  const record = await getPasswordRecord(env);
  if (!record) return false;
  const actual = await hashPassword(String(password || ""), record.salt);
  return constantTimeEqual(fromBase64Url(actual), fromBase64Url(record.hash));
};

export const updatePassword = async (password, env) => {
  if (!env.DB) throw new Error("密码数据库不可用");
  const salt = toBase64Url(crypto.getRandomValues(new Uint8Array(18)));
  const hash = await hashPassword(password, salt);
  await env.DB.prepare(
    `INSERT INTO admin_settings
      (id, password_salt, password_hash, updated_at)
     VALUES (1, ?, ?, ?)
     ON CONFLICT(id) DO UPDATE SET
       password_salt = excluded.password_salt,
       password_hash = excluded.password_hash,
       updated_at = excluded.updated_at`,
  )
    .bind(salt, hash, Date.now())
    .run();
};

export const createSessionCookie = async (env) => {
  if (!env.SESSION_SECRET) throw new Error("SESSION_SECRET is not configured");
  const expiresAt = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = toBase64Url(
    encoder.encode(JSON.stringify({ role: "admin", exp: expiresAt })),
  );
  const signature = toBase64Url(await sign(payload, env.SESSION_SECRET));
  return `${SESSION_COOKIE}=${payload}.${signature}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
};

export const clearSessionCookie = () =>
  `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0`;

export const isAdminRequest = async (request, env) => {
  if (!env.SESSION_SECRET) return false;
  const cookie = request.headers.get("Cookie") || "";
  const token = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  if (!token) return false;
  const [payload, signature] = token.split(".");
  if (!payload || !signature) return false;
  const expected = toBase64Url(await sign(payload, env.SESSION_SECRET));
  if (!constantTimeEqual(fromBase64Url(signature), fromBase64Url(expected))) return false;
  try {
    const parsed = JSON.parse(new TextDecoder().decode(fromBase64Url(payload)));
    return parsed.role === "admin" && Number(parsed.exp) > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
};

