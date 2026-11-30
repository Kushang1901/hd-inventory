import { NextResponse } from "next/server";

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

export function resolveAllowedOrigin(request?: Request): string {
  const allowed = getAllowedOrigins();
  const origin = request?.headers.get("origin");
  if (origin && allowed.includes(origin)) {
    return origin;
  }
  return "https://hoteldevang.com";
}

export function corsHeaders(request?: Request): Record<string, string> {
  return {
    "Access-Control-Allow-Origin": resolveAllowedOrigin(request),
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-telegram-bot-api-secret-token",
    "Access-Control-Max-Age": "86400",
  };
}

export function corsResponse(response: NextResponse, request?: Request) {
  const headers = corsHeaders(request);
  Object.entries(headers).forEach(([key, value]) => {
    response.headers.set(key, value);
  });
  return response;
}

export function handleOptions(request?: Request) {
  return new NextResponse(null, {
    status: 204,
    headers: corsHeaders(request),
  });
}
