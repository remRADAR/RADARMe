/**
 * Session token codec — pure, dependency-free.
 * ============================================
 *
 * Deliberately has no imports and touches no environment: it is only the
 * maths of "sign this payload", "verify this token". That keeps it unit
 * testable by the contract runner, and keeps the secret *out* of it — the
 * caller supplies the key.
 *
 * Format:  base64url(payload).base64url(HMAC-SHA256(payload))
 *
 * The payload is signed, not encrypted. It holds an email and two timestamps
 * and nothing else sensitive; it is HttpOnly so the browser's scripts cannot
 * read it either way.
 */

export type SessionRole = "artist" | "admin";

export type SessionPayload = {
  /** The `users.id` this session was minted for. */
  sub: string;
  email: string;
  /** Display name at the time of issue. Cosmetic only — never authorises. */
  name: string;
  /** Role at the time of issue. Re-checked against the table on every load. */
  role: SessionRole;
  /** Seconds since epoch. */
  iat: number;
  /** Seconds since epoch. */
  exp: number;
};

export const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 hours

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlDecode(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const padded = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
    // Backed by a plain ArrayBuffer (not SharedArrayBuffer) so it satisfies
    // WebCrypto's BufferSource without a cast.
    const out = new Uint8Array(new ArrayBuffer(binary.length));
    for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function signSession(payload: SessionPayload, secret: string): Promise<string> {
  const body = base64UrlEncode(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(body));
  return `${body}.${base64UrlEncode(new Uint8Array(signature))}`;
}

/**
 * Verify a token. Returns `null` for anything that is not well-formed,
 * correctly signed and unexpired. Never throws — a hostile or truncated cookie
 * must degrade to "signed out", never to a 500 or an authenticated session.
 */
export async function verifySession(
  token: string | undefined | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): Promise<SessionPayload | null> {
  if (!token) return null;

  const separator = token.lastIndexOf(".");
  if (separator <= 0) return null;

  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  if (!body || !signature) return null;

  const signatureBytes = base64UrlDecode(signature);
  if (!signatureBytes) return null;

  const key = await importHmacKey(secret);
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    signatureBytes,
    new TextEncoder().encode(body),
  );
  if (!valid) return null;

  const payloadBytes = base64UrlDecode(body);
  if (!payloadBytes) return null;

  let payload: SessionPayload;
  try {
    payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as SessionPayload;
  } catch {
    return null;
  }

  if (
    typeof payload?.sub !== "string" ||
    typeof payload?.email !== "string" ||
    typeof payload?.name !== "string" ||
    (payload?.role !== "artist" && payload?.role !== "admin") ||
    typeof payload?.iat !== "number" ||
    typeof payload?.exp !== "number"
  ) {
    return null;
  }

  if (payload.exp <= nowSeconds) return null;

  return payload;
}

export function buildPayload(
  email: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  subject?: string,
  name = "",
  role: SessionRole = "artist",
): SessionPayload {
  return {
    sub: subject ?? crypto.randomUUID(),
    email,
    name,
    role,
    iat: nowSeconds,
    exp: nowSeconds + SESSION_TTL_SECONDS,
  };
}

/**
 * Constant-time string comparison.
 *
 * Used for the access-password digest check. `===` on strings short-circuits at
 * the first differing character, which leaks how much of a guess was correct.
 */
export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** SHA-256 of a string as lowercase hex. Used to compare against a stored digest. */
export async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
