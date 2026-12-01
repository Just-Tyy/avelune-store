
import { NextRequest, NextResponse } from "next/server";

import { confirmMonnifyPayment } from "@/lib/checkout-payment";

export async function GET(request: NextRequest) {
  const paymentReference =
    request.nextUrl.searchParams.get("paymentReference");

  if (!paymentReference) {
    return NextResponse.redirect(
      new URL("/checkout?payment=unverified", request.url)
    );
  }

  try {
    const result =
      await confirmMonnifyPayment(paymentReference);

    if (result.success && result.requiresRefundReview) {
      const url = new URL(
        "/checkout?payment=review",
        request.url
      );

      url.searchParams.set("order", result.orderNumber);

      return NextResponse.redirect(url);
    }

    if (result.success) {
      const url = new URL(
        "/checkout?payment=success",
        request.url
      );

      url.searchParams.set("order", result.orderNumber);

      return NextResponse.redirect(url);
    }

    return NextResponse.redirect(
      new URL("/checkout?payment=pending", request.url)
    );
  } catch (error) {
    console.error("Monnify callback error:", error);

    return NextResponse.redirect(
      new URL("/checkout?payment=unverified", request.url)
    );
  }
}
