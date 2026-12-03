
import { NextRequest, NextResponse } from "next/server";
import { CURRENCY_COOKIE_NAME, SUPPORTED_CURRENCIES } from "@/lib/store-currency";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const currency = String(body?.currency ?? "")
      .trim()
      .toUpperCase();

    if (
      !SUPPORTED_CURRENCIES.includes(
        currency as (typeof SUPPORTED_CURRENCIES)[number]
      )
    ) {
      return NextResponse.json(
        { error: "Unsupported currency." },
        { status: 400 }
      );
    }

    const response = NextResponse.json({
      success: true,
      currency,
    });

    response.cookies.set({
      name: CURRENCY_COOKIE_NAME,
      value: currency,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "Unable to save currency preference." },
      { status: 400 }
    );
  }
}

