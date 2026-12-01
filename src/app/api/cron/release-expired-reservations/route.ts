import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { expireCheckoutReservations } from "@/lib/expire-checkout-reservations";


function isAuthorized(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    return false;
  }

  const supplied =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    request.headers.get("x-cron-secret") ??
    "";

  if (!supplied || supplied.length !== secret.length) {
    return false;
  }

  return timingSafeEqual(
    Buffer.from(supplied),
    Buffer.from(secret)
  );
}

export async function GET(request: NextRequest) {
  if (!isAuthorized(request)) {
    return NextResponse.json(
      { error: "Unauthorized." },
      { status: 401 }
    );
  }

  try {
    const result = await expireCheckoutReservations();

    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (error) {
    console.error(
      "Expired checkout reservation cleanup failed:",
      error
    );

    return NextResponse.json(
      { error: "Reservation cleanup failed." },
      { status: 500 }
    );
  }
}
