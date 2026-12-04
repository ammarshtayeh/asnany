import { createHmac, timingSafeEqual } from "crypto";

export type SessionRole = "admin" | "doctor";

type SessionPayload = {
  sub: string;
  role: SessionRole;
  exp: number;
};

const encoder = new TextEncoder();

function base64UrlEncode(value: string | Buffer) {
  return Buffer.from(value)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function base64UrlDecode(value: string) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

const DEV_FALLBACK_SECRET = "development-session-secret";

function getSessionSecret(): string | null {
  const secret = process.env.AUTH_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (secret) return secret;

  if (process.env.NODE_ENV === "production") {
    console.error("AUTH_SECRET is missing — refusing to sign/verify sessions. Set AUTH_SECRET in Vercel.");
    return null;
  }

  return DEV_FALLBACK_SECRET;
}

function sign(payload: string, secret: string) {
  return base64UrlEncode(createHmac("sha256", secret).update(payload).digest());
}

export function createSessionToken({ sub, role, maxAgeSeconds }: { sub: string; role: SessionRole; maxAgeSeconds: number }) {
  const secret = getSessionSecret();
  if (!secret) {
    throw new Error("AUTH_SECRET is not configured");
  }

  const payload: SessionPayload = {
    sub,
    role,
    exp: Math.floor(Date.now() / 1000) + maxAgeSeconds,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  return `${encodedPayload}.${sign(encodedPayload, secret)}`;
}

export function verifySessionToken(token: string | undefined | null, role?: SessionRole) {
  if (!token || !token.includes(".")) return null;
  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return null;

  const secret = getSessionSecret();
  if (!secret) return null;

  const expected = sign(encodedPayload, secret);
  const signatureBuffer = encoder.encode(signature);
  const expectedBuffer = encoder.encode(expected);
  if (signatureBuffer.length !== expectedBuffer.length || !timingSafeEqual(signatureBuffer, expectedBuffer)) return null;

  try {
    const payload = JSON.parse(base64UrlDecode(encodedPayload)) as SessionPayload;
    if (!payload.sub || !payload.role || !payload.exp) return null;
    if (role && payload.role !== role) return null;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
