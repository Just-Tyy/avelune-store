
import { NextResponse } from "next/server";

import { sql } from "@/lib/db";

type ReviewSubmission = {
  productSku?: unknown;
  customerName?: unknown;
  customerEmail?: unknown;
  rating?: unknown;
  title?: unknown;
  review?: unknown;
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ReviewSubmission;

    const productSku =
      typeof body.productSku === "string"
        ? body.productSku.trim()
        : "";

    const customerName =
      typeof body.customerName === "string"
        ? body.customerName.trim()
        : "";

    const customerEmail =
      typeof body.customerEmail === "string"
        ? body.customerEmail.trim().toLowerCase()
        : "";

    const rating = Number(body.rating);

    const title =
      typeof body.title === "string"
        ? body.title.trim()
        : "";

    const review =
      typeof body.review === "string"
        ? body.review.trim()
        : "";

    if (!productSku || productSku.length > 100) {
      return NextResponse.json(
        { error: "This product could not be identified." },
        { status: 400 }
      );
    }

    if (!customerName || customerName.length > 80) {
      return NextResponse.json(
        { error: "Enter your name (maximum 80 characters)." },
        { status: 400 }
      );
    }

    if (
      !customerEmail ||
      customerEmail.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)
    ) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Choose a rating between 1 and 5 stars." },
        { status: 400 }
      );
    }

    if (title.length > 120) {
      return NextResponse.json(
        { error: "Your review title is too long." },
        { status: 400 }
      );
    }

    if (!review || review.length < 10 || review.length > 2000) {
      return NextResponse.json(
        {
          error:
            "Your review must contain between 10 and 2,000 characters.",
        },
        { status: 400 }
      );
    }

    const product = await sql`
      SELECT sku
      FROM public.products
      WHERE sku = ${productSku}
      LIMIT 1
    `;

    if (!product.length) {
      return NextResponse.json(
        { error: "This product could not be found." },
        { status: 404 }
      );
    }

    // Verification is calculated on the server.
    // The customer cannot submit their own verified status or order ID.
    const matchingOrders = await sql`
      SELECT o.id
      FROM public.orders AS o
      INNER JOIN public.order_items AS oi
        ON oi.order_id = o.id
      WHERE LOWER(o.customer_email_snapshot) = ${customerEmail}
        AND oi.product_sku = ${productSku}
        AND o.payment_status = 'paid'
      ORDER BY
        o.confirmed_at DESC NULLS LAST,
        o.created_at DESC
      LIMIT 1
    `;

    const matchingOrder = matchingOrders[0] ?? null;
    const orderId = matchingOrder?.id ?? null;
    const isVerifiedPurchase = Boolean(matchingOrder);

    await sql`
      INSERT INTO public.product_reviews (
        product_sku,
        order_id,
        customer_name,
        customer_email,
        rating,
        title,
        review,
        is_verified_purchase,
        status
      )
      VALUES (
        ${productSku},
        ${orderId},
        ${customerName},
        ${customerEmail},
        ${rating},
        ${title || null},
        ${review},
        ${isVerifiedPurchase},
        'pending'
      )
    `;

    return NextResponse.json(
      {
        success: true,
        message:
          "Thank you. Your review has been submitted for approval.",
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Review submission error:", error);

    return NextResponse.json(
      {
        error:
          "We couldn't submit your review right now. Please try again.",
      },
      { status: 500 }
    );
  }
}
