import { NextRequest, NextResponse } from "next/server";

const DEFAULT_ALLOWED_ORIGINS = [
  "https://hoteldevang.com",
  "https://www.hoteldevang.com",
  "https://devang-inventory.vercel.app",
];

function getAllowedOrigins(): string[] {
  const envOrigins = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const devOrigins =
    process.env.NODE_ENV !== "production"
      ? ["http://localhost:3000", "http://localhost:3001", "http://127.0.0.1:3000"]
      : [];

  return Array.from(new Set([...DEFAULT_ALLOWED_ORIGINS, ...envOrigins, ...devOrigins]));
}

function getEdgeJwtSecret(): string | null {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  if (process.env.NODE_ENV !== "production") {
    return "dev_only_fallback_secret_change_in_prod";
  }
  return null;
}

function base64UrlToUint8Array(base64url: string): Uint8Array {
  const base64 = base64url.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function base64UrlToString(base64url: string): string {
  const bytes = base64UrlToUint8Array(base64url);
  return new TextDecoder().decode(bytes);
}

async function verifyAdminSessionEdge(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const secret = getEdgeJwtSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 3) return false;

  const [headerB64, payloadB64, sigB64] = parts;

  try {
    const header = JSON.parse(base64UrlToString(headerB64));
    if (header?.alg !== "HS256" || header?.typ !== "JWT") {
      return false;
    }

    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );

    const signatureBytes = base64UrlToUint8Array(sigB64);
    const dataBytes = encoder.encode(`${headerB64}.${payloadB64}`);
    const isValid = await crypto.subtle.verify(
      "HMAC",
      key,
      signatureBytes.buffer as ArrayBuffer,
      dataBytes
    );
    if (!isValid) return false;

    const payload = JSON.parse(base64UrlToString(payloadB64));
    if (typeof payload.exp !== "number" || Date.now() > payload.exp) {
      return false;
    }
    return payload.role === "admin";
  } catch {
    return false;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Block cross-origin requests from unauthorized third-party domains on /api/public/*
  if (pathname.startsWith("/api/public/")) {
    const origin = request.headers.get("origin");
    if (origin && !getAllowedOrigins().includes(origin)) {
      return NextResponse.json(
        { success: false, error: "Origin not allowed" },
        { status: 403 }
      );
    }
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  // Allow auth, telegram webhook, and public session logging endpoints
  if (
    pathname.startsWith("/api/auth/") ||
    pathname === "/api/telegram-webhook" ||
    pathname === "/api/log-session"
  ) {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  // Protect all private admin API routes at the edge
  if (pathname.startsWith("/api/")) {
    const token = request.cookies.get("admin_session")?.value;
    const isAuthed = await verifyAdminSessionEdge(token);
    if (!isAuthed) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  // Protect admin dashboard & assistant pages at the edge
  if (pathname.startsWith("/dashboard") || pathname.startsWith("/assistant")) {
    const token = request.cookies.get("admin_session")?.value;
    const isAuthed = await verifyAdminSessionEdge(token);
    if (!isAuthed) {
      const loginUrl = new URL("/login", request.url);
      return NextResponse.redirect(loginUrl);
    }
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  if (pathname === "/login") {
    const res = NextResponse.next();
    res.headers.set("X-Robots-Tag", "noindex, nofollow");
    return res;
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/assistant/:path*", "/login", "/api/:path*"],
};
