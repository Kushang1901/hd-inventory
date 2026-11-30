import crypto from "crypto";
import { cookies } from "next/headers";

function getJwtSecret(): string | null {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  if (process.env.NODE_ENV !== "production") {
    return "dev_only_fallback_secret_change_in_prod";
  }
  return null;
}

export function signToken(payload: Record<string, any>): string {
  const secret = getJwtSecret();
  if (!secret) {
    throw new Error("JWT_SECRET environment variable is required in production.");
  }

  const header = { alg: "HS256", typ: "JWT" };
  const enrichedPayload = {
    ...payload,
    iat: payload.iat ?? Date.now(),
    jti: payload.jti ?? crypto.randomUUID(),
  };

  const base64Header = Buffer.from(JSON.stringify(header)).toString("base64url");
  const base64Payload = Buffer.from(JSON.stringify(enrichedPayload)).toString("base64url");

  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(`${base64Header}.${base64Payload}`);
  const signature = hmac.digest().toString("base64url");

  return `${base64Header}.${base64Payload}.${signature}`;
}

export function verifyToken(token: string): Record<string, any> | null {
  if (!token || typeof token !== "string") return null;

  const secret = getJwtSecret();
  if (!secret) return null;

  const parts = token.split(".");
  if (parts.length !== 3) return null;

  const [header, payload, signature] = parts;

  try {
    const decodedHeader = JSON.parse(Buffer.from(header, "base64url").toString("utf8"));
    if (decodedHeader?.alg !== "HS256" || decodedHeader?.typ !== "JWT") {
      return null;
    }
  } catch {
    return null;
  }

  const hmac = crypto.createHmac("sha256", secret);
  hmac.update(`${header}.${payload}`);
  const expectedSignature = hmac.digest().toString("base64url");

  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const actualBuf = Buffer.from(signature, "utf8");
  if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
    return null;
  }

  try {
    const decodedPayload = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (typeof decodedPayload.exp !== "number" || Date.now() > decodedPayload.exp) {
      return null;
    }
    return decodedPayload;
  } catch {
    return null;
  }
}

export async function requireAdmin(): Promise<boolean> {
  const cookieStore = await cookies();
  const tokenCookie = cookieStore.get("admin_session");
  if (!tokenCookie || !tokenCookie.value) return false;
  const payload = verifyToken(tokenCookie.value);
  return Boolean(payload && payload.role === "admin");
}
