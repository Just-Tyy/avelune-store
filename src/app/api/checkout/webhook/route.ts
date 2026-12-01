
import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";

import { confirmMonnifyPayment } from "@/lib/checkout-payment";

type MonnifyWebhook = {
  eventType?: string;
  eventData?: {
    paymentReference?: string;
    paymentStatus?: string;
  };
};

function verifyWebhookSignature(
  rawBody: string,
  signature: string
): boolean {
  const secret = process.env.MONNIFY_API_SECRET;

  if (!secret || !signature) return false;

  const expected = createHmac("sha512", secret)
    .update(rawBody)
    .digest("hex");

  const receivedBuffer = Buffer.from(signature, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");

  if (
    receivedBuffer.length !== expectedBuffer.length ||
    receivedBuffer.length === 0
  ) {
    return false;
  }

  return timingSafeEqual(receivedBuffer, expectedBuffer);
}

export async function POST(request: NextRequest) {
  try {
    const rawBody = await request.text();

    const signature =
      request.headers.get("monnify-signature") ?? "";

    const isLive =
      process.env.MONNIFY_ENVIRONMENT === "live";

    if (isLive && !signature) {
      return NextResponse.json(
        { error: "Missing webhook signature." },
        { status: 401 }
      );
    }

    if (
      signature &&
      !verifyWebhookSignature(rawBody, signature)
    ) {
      return NextResponse.json(
        { error: "Invalid webhook signature." },
        { status: 401 }
      );
    }

    const payload = JSON.parse(rawBody) as MonnifyWebhook;

    if (
      payload.eventType !== "SUCCESSFUL_TRANSACTION" ||
      !payload.eventData?.paymentReference
    ) {
      return NextResponse.json({ received: true });
    }

    await confirmMonnifyPayment(
      payload.eventData.paymentReference
    );

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Monnify webhook error:", error);

    return NextResponse.json(
      { error: "Webhook processing failed." },
      { status: 500 }
    );
  }
}
