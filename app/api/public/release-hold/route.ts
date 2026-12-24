import { NextResponse } from "next/server";
import { connectToDatabase, prisma } from "@/lib/db";
import { corsResponse, handleOptions } from "@/lib/cors";

export async function OPTIONS() {
  return handleOptions();
}

export async function POST(request: Request) {
  try {
    const { orderId } = await request.json();

    if (!orderId || typeof orderId !== "string") {
      return corsResponse(
        NextResponse.json(
          { success: false, error: "Missing orderId" },
          { status: 400 }
        )
      );
    }

    await connectToDatabase();

    // Only release holds that are still ACTIVE (never touch CONVERTED holds).
    const updated = await prisma.roomHold.updateMany({
      where: {
        razorpayOrderId: orderId,
        status: "ACTIVE",
      },
      data: {
        status: "RELEASED",
      },
    });

    return corsResponse(
      NextResponse.json({
        success: true,
        releasedCount: updated.count,
      })
    );
  } catch (err: any) {
    return corsResponse(
      NextResponse.json(
        { success: false, error: err.message || "Failed to release hold" },
        { status: 500 }
      )
    );
  }
}
