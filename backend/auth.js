import { randomBytes, scryptSync, timingSafeEqual, createHash } from "node:crypto";

const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Hash a plaintext password using scrypt with a random 16-byte salt.
 */
export function hashPassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    throw new Error("Password must be at least 8 characters.");
  }
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64, SCRYPT_PARAMS).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

/**
 * Verify a plaintext password against a stored scrypt hash in constant time.
 */
export function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || typeof storedHash !== "string") return false;
  const parts = storedHash.split(":");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  try {
    const actual = scryptSync(password, salt, 64, SCRYPT_PARAMS);
    const expected = Buffer.from(expectedHex, "hex");
    if (actual.length !== expected.length) return false;
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

/**
 * Generate a new random bearer/session token and its SHA-256 storage digest.
 */
export function createSessionToken() {
  const token = randomBytes(32).toString("hex");
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  return { token, tokenHash, expiresAt };
}

/**
 * Hash a raw session token for database lookup so raw tokens are never stored.
 */
export function hashToken(token) {
  return createHash("sha256").update(String(token || "")).digest("hex");
}

/**
 * Extract an auth token from Authorization: Bearer <token> or Cookie header.
 */
export function extractTokenFromRequest(req) {
  const auth = req.headers.authorization;
  if (typeof auth === "string" && auth.startsWith("Bearer ")) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  const cookie = req.headers.cookie;
  if (typeof cookie === "string") {
    for (const part of cookie.split(";")) {
      const idx = part.indexOf("=");
      if (idx === -1) continue;
      const name = part.slice(0, idx).trim();
      const val = part.slice(idx + 1).trim();
      if (name === "medrag_session" && val) return decodeURIComponent(val);
    }
  }
  return null;
}

/**
 * Format an HttpOnly session cookie string.
 */
export function sessionCookieHeader(token, maxAgeSeconds = 7 * 24 * 60 * 60) {
  const value = token ? encodeURIComponent(token) : "";
  return `medrag_session=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSeconds}`;
}
