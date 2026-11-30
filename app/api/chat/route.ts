import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { generateAssistantReply } from "@/lib/assistantService";

export async function POST(request: Request) {
  try {
    if (!(await requireAdmin())) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { sessionId, messages, userMessage } = body;

    const result = await generateAssistantReply({
      sessionId,
      messages,
      userMessage,
      mode: "admin",
    });

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error: any) {
    console.error("Chat API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Assistant service error",
      },
      { status: 500 }
    );
  }
}
