import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { SignJWT, jwtVerify } from "jose";
import { query } from "./db.js";
import { ApiError } from "./errors.js";

const scrypt = promisify(scryptCb);

function secret() {
  const value = process.env.JWT_SECRET ?? "";
  if (value.length < 32) throw new Error("JWT_SECRET wajib diisi, minimal 32 karakter.");
  return new TextEncoder().encode(value);
}

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(password, stored) {
  const [salt, key] = stored.split(":").map((part) => Buffer.from(part, "hex"));
  return timingSafeEqual(key, await scrypt(password, salt, 64));
}

export const createToken = (userId) =>
  new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret());

/** Baca token jika ada. req.userId kosong berarti pengunjung belum masuk. */
export async function optionalAuth(req, res, next) {
  const [scheme, token] = (req.get("authorization") ?? "").split(" ");
  if (scheme !== "Bearer" || !token) return next();
  const key = secret();
  try {
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    req.userId = Number(payload.sub);
  } catch {
    throw new ApiError(401, "INVALID_TOKEN", "Sesi tidak berlaku. Silakan masuk lagi.");
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.userId) throw new ApiError(401, "UNAUTHORIZED", "Silakan masuk terlebih dahulu.");
  next();
}

/**
 * Batasi percobaan masuk: 10 kali per 15 menit untuk tiap kombinasi IP dan email.
 * Hitungan disimpan di database karena memori instance serverless tidak dibagi.
 */
export async function limitAttempts(key) {
  const { rows } = await query(
    `INSERT INTO auth_attempts AS a (key, count, window_start) VALUES ($1, 1, now())
     ON CONFLICT (key) DO UPDATE SET
       count        = CASE WHEN a.window_start < now() - interval '15 minutes' THEN 1 ELSE a.count + 1 END,
       window_start = CASE WHEN a.window_start < now() - interval '15 minutes' THEN now() ELSE a.window_start END
     RETURNING count`,
    [key],
  );
  if (rows[0].count > 10) {
    throw new ApiError(429, "TOO_MANY_ATTEMPTS", "Terlalu banyak percobaan. Coba lagi dalam 15 menit.");
  }
}
