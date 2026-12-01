
import { NextRequest, NextResponse } from "next/server";
import { connection } from "next/server";
import { sql } from "@/lib/db";

export async function GET(request: NextRequest) {
  await connection();

  try {
    const orderNumber =
      request.nextUrl.searchParams.get("order");

    if (!orderNumber || orderNumber.length > 100) {
      return NextResponse.json(
        { error: "Invalid order reference." },
        { status: 400 }
      );
    }

    const rows = await sql`
      SELECT
        order_status,
        payment_status
      FROM public.orders
      WHERE order_number = ${orderNumber}
      LIMIT 1
    `;

    if (!rows.length) {
      return NextResponse.json(
        { error: "Order not found." },
        { status: 404 }
      );
    }

    const order = rows[0] as {
      order_status: string;
      payment_status: string;
    };

    const paymentReceived =
      order.payment_status === "paid";

    const requiresRefundReview =
      paymentReceived &&
      order.order_status === "cancelled";

    return NextResponse.json({
      paid: paymentReceived && !requiresRefundReview,
      paymentReceived,
      requiresRefundReview,
      orderStatus: order.order_status,
      paymentStatus: order.payment_status,
    });
  } catch (error) {
    console.error("Checkout status error:", error);

    return NextResponse.json(
      { error: "Unable to check order status." },
      { status: 500 }
    );
  }
}
