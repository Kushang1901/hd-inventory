import { NextResponse } from "next/server";
import { corsResponse, handleOptions } from "@/lib/cors";
import { generateAssistantReply } from "@/lib/assistantService";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";

export async function OPTIONS(request: Request) {
  return handleOptions(request);
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const limit = checkRateLimit(`public-chat:${ip}`, 30, 60_000);
    if (!limit.allowed) {
      return corsResponse(
        NextResponse.json(
          { success: false, error: `Too many requests. Please try again in ${limit.retryAfterSeconds}s.` },
          { status: 429 }
        ),
        request
      );
    }

    const body = await request.json().catch(() => ({}));
    const { sessionId, messages, userMessage } = body;

    const result = await generateAssistantReply({
      sessionId,
      messages,
      userMessage,
      mode: "guest", // Always guest mode on public route
    });

    return corsResponse(
      NextResponse.json({
        success: true,
        ...result,
      }),
      request
    );
  } catch (error: any) {
    console.error("Public chat API error:", error);
    return corsResponse(
      NextResponse.json(
        {
          success: false,
          error: error.message || "Public assistant service error",
        },
        { status: 500 }
      ),
      request
    );
  }
}
