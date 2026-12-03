
import { NextRequest, NextResponse } from "next/server";

import { sql } from "@/lib/db";
import { getStorefrontSettings } from "@/lib/store-settings";

type CheckoutItem = {
  variantId: string;
  quantity: number;
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const items = body.items as CheckoutItem[];

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json(
        { error: "Your cart is empty." },
        { status: 400 }
      );
    }

    if (items.length > 50) {
      return NextResponse.json(
        { error: "Too many items in one checkout." },
        { status: 400 }
      );
    }

    const seen = new Set<string>();

    const safeItems = items.map((item) => {
      const variantId = String(item?.variantId ?? "");
      const quantity = Number(item?.quantity);

      if (!/^\d+$/.test(variantId)) {
        throw new Error("Invalid product variant.");
      }

      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 100
      ) {
        throw new Error("Invalid item quantity.");
      }

      if (seen.has(variantId)) {
        throw new Error("Duplicate cart items were detected.");
      }

      seen.add(variantId);

      return { variantId, quantity };
    });

    const settings = await getStorefrontSettings();

    if (settings.currency_code !== "NGN") {
      return NextResponse.json(
        {
          error:
            "Monnify checkout currently supports NGN payments only.",
        },
        { status: 400 }
      );
    }

    const quote = await sql`
      WITH input_items AS MATERIALIZED (
        SELECT *
        FROM jsonb_to_recordset(
          ${JSON.stringify(safeItems)}::jsonb
        ) AS x(
          "variantId" bigint,
          quantity integer
        )
      ),

      exchange_rate AS MATERIALIZED (
        SELECT
          base_currency,
          quote_currency,
          reference_rate,
          buffer_percent,
          effective_rate,
          source,
          source_published_at,
          fetched_at
        FROM public.store_exchange_rates
        WHERE base_currency = 'USD'
          AND quote_currency = 'NGN'
          AND reference_rate > 0
          AND effective_rate > 0
        LIMIT 1
      ),

      quote_lines AS MATERIALIZED (
        SELECT
          pv.id AS variant_id,
          x.quantity,

          CASE
            WHEN UPPER(BTRIM(p.currency)) = er.base_currency
              THEN ROUND(
                COALESCE(pv.price_override, p.base_price)
                * er.effective_rate,
                2
              )

            WHEN UPPER(BTRIM(p.currency)) = er.quote_currency
              THEN ROUND(
                COALESCE(pv.price_override, p.base_price),
                2
              )

            ELSE NULL
          END AS unit_price,

          (
            li.quantity_on_hand - li.quantity_reserved
            >= x.quantity
          ) AS in_stock

        FROM input_items x

        INNER JOIN public.product_variants pv
          ON pv.id = x."variantId"
         AND pv.is_active = true

        INNER JOIN public.products p
          ON p.sku = pv.product_sku
         AND p.status = 'active'

        INNER JOIN public.collections c
          ON c.slug = p.collection_slug
         AND c.is_active = true

        INNER JOIN public.inventory li
          ON li.variant_id = pv.id

        CROSS JOIN exchange_rate er

        WHERE COALESCE(pv.price_override, p.base_price) > 0
          AND UPPER(BTRIM(p.currency)) IN (
            er.base_currency,
            er.quote_currency
          )
      )

      SELECT
        (
          SELECT COUNT(*)::integer
          FROM input_items
        ) AS requested_count,

        COUNT(*)::integer AS matched_count,

        COALESCE(
          BOOL_AND(quote_lines.in_stock),
          false
        ) AS all_in_stock,

        ROUND(
          COALESCE(
            SUM(quote_lines.unit_price * quote_lines.quantity),
            0
          ),
          2
        )::text AS amount,

        er.base_currency,
        er.quote_currency,
        er.reference_rate::text AS reference_rate,
        er.buffer_percent::text AS buffer_percent,
        er.effective_rate::text AS effective_rate,
        er.source,
        er.source_published_at,
        er.fetched_at

      FROM quote_lines

      CROSS JOIN exchange_rate er

      GROUP BY
        er.base_currency,
        er.quote_currency,
        er.reference_rate,
        er.buffer_percent,
        er.effective_rate,
        er.source,
        er.source_published_at,
        er.fetched_at
    `;

    if (!quote.length) {
      return NextResponse.json(
        {
          error:
            "The NGN checkout exchange rate is unavailable. Please try again later.",
        },
        { status: 503 }
      );
    }

    const result = quote[0] as {
      requested_count: number;
      matched_count: number;
      all_in_stock: boolean;
      amount: string;
      base_currency: string;
      quote_currency: string;
      reference_rate: string;
      buffer_percent: string;
      effective_rate: string;
      source: string;
      source_published_at: string | null;
      fetched_at: string;
    };

    if (
      result.matched_count !== result.requested_count ||
      !result.all_in_stock
    ) {
      return NextResponse.json(
        {
          error:
            "One or more items are unavailable or out of stock. Please refresh your cart.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      quote: {
        amount: result.amount,
        currency: result.quote_currency,
        baseCurrency: result.base_currency,
        referenceRate: result.reference_rate,
        bufferPercent: result.buffer_percent,
        effectiveRate: result.effective_rate,
        source: result.source,
        sourcePublishedAt: result.source_published_at,
        fetchedAt: result.fetched_at,
      },
    });
  } catch (error) {
    console.error("Checkout quote error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to calculate your checkout estimate.",
      },
      { status: 400 }
    );
  }
}
