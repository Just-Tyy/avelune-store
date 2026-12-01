
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

import { sql } from "@/lib/db";
import { getStorefrontSettings } from "@/lib/store-settings";
import { initializeMonnifyTransaction } from "@/lib/monnify";

type CheckoutItem = {
  variantId: string;
  quantity: number;
};

type CheckoutAddress = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2?: string;
  city: string;
  state: string;
  postalCode?: string;
  country: string;
};

function isValidAddress(value: unknown): value is CheckoutAddress {
  if (!value || typeof value !== "object") return false;

  const address = value as Record<string, unknown>;

  const required = [
    "firstName",
    "lastName",
    "email",
    "phone",
    "addressLine1",
    "city",
    "state",
    "country",
  ];

  return (
    required.every(
      (key) =>
        typeof address[key] === "string" &&
        address[key].trim().length > 0
    ) &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(address.email))
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const items = body.items as CheckoutItem[];
    const address = body.address;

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

    if (!isValidAddress(address)) {
      return NextResponse.json(
        { error: "Please provide valid delivery details." },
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

    const customerName =
      `${address.firstName.trim()} ${address.lastName.trim()}`;

    const orderNumber =
      `AVL-${Date.now()}-${randomUUID()
        .slice(0, 8)
        .toUpperCase()}`;

    const paymentReference =
      `AVL-PAY-${randomUUID().replace(/-/g, "").toUpperCase()}`;

    const shippingAddress = {
      firstName: address.firstName.trim(),
      lastName: address.lastName.trim(),
      email: address.email.trim().toLowerCase(),
      phone: address.phone.trim(),
      addressLine1: address.addressLine1.trim(),
      addressLine2: address.addressLine2?.trim() || null,
      city: address.city.trim(),
      state: address.state.trim(),
      postalCode: address.postalCode?.trim() || null,
      country: address.country.trim(),
    };

    const created = await sql`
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
        WHERE id = 1
          AND base_currency = 'USD'
          AND quote_currency = 'NGN'
          AND reference_rate > 0
          AND effective_rate > 0
      ),

      locked_inventory AS MATERIALIZED (
        SELECT
          i.variant_id,
          i.quantity_on_hand,
          i.quantity_reserved
        FROM public.inventory i
        INNER JOIN input_items x
          ON x."variantId" = i.variant_id
        FOR UPDATE OF i
      ),

      checkout_lines AS MATERIALIZED (
        SELECT
          pv.id AS variant_id,
          pv.variant_sku,
          pv.size,
          pv.color,
          p.sku AS product_sku,
          p.name AS product_name,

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

          x.quantity,

          (
            SELECT pi.image_path
            FROM public.product_images pi
            WHERE pi.product_sku = p.sku
              AND pi.view_type = 'front'
            ORDER BY pi.sort_order ASC
            LIMIT 1
          ) AS image_path,

          li.quantity_on_hand,
          li.quantity_reserved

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

        INNER JOIN locked_inventory li
          ON li.variant_id = pv.id

        CROSS JOIN exchange_rate er

        WHERE COALESCE(pv.price_override, p.base_price) > 0
          AND UPPER(BTRIM(p.currency)) IN (
            er.base_currency,
            er.quote_currency
          )
      ),

      reserved_inventory AS (
        UPDATE public.inventory i
        SET
          quantity_reserved = i.quantity_reserved + cl.quantity,
          updated_at = NOW()

        FROM checkout_lines cl

        WHERE i.variant_id = cl.variant_id

          AND (SELECT COUNT(*) FROM input_items) > 0

          AND (
            SELECT COUNT(*) FROM checkout_lines
          ) = (
            SELECT COUNT(*) FROM input_items
          )

          AND (
            SELECT COUNT(*) FROM locked_inventory
          ) = (
            SELECT COUNT(*) FROM input_items
          )

          AND NOT EXISTS (
            SELECT 1
            FROM checkout_lines line
            WHERE
              line.quantity_on_hand
              - line.quantity_reserved < line.quantity
          )

        RETURNING
          i.variant_id,
          i.quantity_on_hand,
          i.quantity_reserved,
          i.quantity_reserved - cl.quantity AS old_reserved,
          cl.quantity
      ),

      reservation_movements AS (
        INSERT INTO public.inventory_movements (
          variant_id,
          movement_type,
          quantity_on_hand_delta,
          quantity_reserved_delta,
          quantity_on_hand_before,
          quantity_on_hand_after,
          quantity_reserved_before,
          quantity_reserved_after,
          reference,
          notes
        )

        SELECT
          r.variant_id,
          'reservation',
          0,
          r.quantity,
          r.quantity_on_hand,
          r.quantity_on_hand,
          r.old_reserved,
          r.quantity_reserved,
          ${orderNumber},
          'Stock reserved for a new Monnify checkout.'

        FROM reserved_inventory r

        RETURNING id
      ),

      created_order AS (
        INSERT INTO public.orders (
          order_number,
          customer_name_snapshot,
          customer_email_snapshot,
          customer_phone_snapshot,
          shipping_address,
          subtotal,
          discount_total,
          shipping_total,
          tax_total,
          grand_total,
          currency,
          fx_base_currency,
          fx_quote_currency,
          fx_reference_rate,
          fx_buffer_percent,
          fx_effective_rate,
          fx_source,
          fx_source_published_at,
          fx_rate_updated_at,
          order_status,
          payment_status,
          fulfilment_status
        )

        SELECT
          ${orderNumber},
          ${customerName},
          ${shippingAddress.email},
          ${shippingAddress.phone},
          ${JSON.stringify(shippingAddress)}::jsonb,

          totals.subtotal,
          0,
          0,
          0,
          totals.subtotal,

          ${settings.currency_code},

          er.base_currency,
          er.quote_currency,
          er.reference_rate,
          er.buffer_percent,
          er.effective_rate,
          er.source,
          er.source_published_at,
          er.fetched_at,

          'pending',
          'pending',
          'unfulfilled'

        FROM (
          SELECT
            SUM(unit_price * quantity) AS subtotal
          FROM checkout_lines
        ) totals

        CROSS JOIN exchange_rate er

        WHERE
          (SELECT COUNT(*) FROM checkout_lines)
          = (SELECT COUNT(*) FROM input_items)

          AND (SELECT COUNT(*) FROM reserved_inventory)
          = (SELECT COUNT(*) FROM input_items)

          AND (SELECT COUNT(*) FROM reservation_movements)
          = (SELECT COUNT(*) FROM input_items)

        RETURNING
          id,
          order_number,
          grand_total::text AS amount
      ),

      inserted_items AS (
        INSERT INTO public.order_items (
          order_id,
          product_sku,
          variant_id,
          product_name_snapshot,
          variant_sku_snapshot,
          size_snapshot,
          color_snapshot,
          product_image_snapshot,
          quantity,
          unit_price,
          line_total
        )

        SELECT
          o.id,
          cl.product_sku,
          cl.variant_id,
          cl.product_name,
          cl.variant_sku,
          cl.size,
          cl.color,
          cl.image_path,
          cl.quantity,
          cl.unit_price,
          cl.unit_price * cl.quantity

        FROM checkout_lines cl
        CROSS JOIN created_order o

        RETURNING id
      ),

      inserted_payment AS (
        INSERT INTO public.order_payments (
          order_id,
          payment_method,
          payment_provider,
          provider_reference,
          amount,
          currency,
          payment_status
        )

        SELECT
          o.id,
          'monnify',
          'monnify',
          ${paymentReference},
          o.amount::numeric,
          ${settings.currency_code},
          'pending'

        FROM created_order o

        RETURNING id
      ),

      inserted_history AS (
        INSERT INTO public.order_status_history (
          order_id,
          status_type,
          previous_status,
          new_status,
          note
        )

        SELECT
          o.id,
          history.status_type,
          NULL,
          'pending',
          history.note

        FROM created_order o

        CROSS JOIN (
          VALUES
            ('order', 'Order created'),
            ('payment', 'Awaiting Monnify payment')
        ) AS history(status_type, note)

        RETURNING id
      )

      SELECT
        id,
        order_number,
        amount
      FROM created_order
    `;

    if (!created.length) {
      return NextResponse.json(
        {
          error:
            "One or more items are unavailable, out of stock, have an unsupported currency, or the exchange rate is not configured. Please refresh your cart or contact support.",
        },
        { status: 409 }
      );
    }

    const order = created[0] as {
      id: number;
      order_number: string;
      amount: string;
    };

    try {
      const checkout = await initializeMonnifyTransaction({
        amount: Number(order.amount),
        customerName,
        customerEmail: shippingAddress.email,
        paymentReference,
        paymentDescription: `AVELUNE order ${order.order_number}`,
        redirectUrl: new URL(
          "/api/checkout/callback",
          request.url
        ).toString(),
        metadata: {
          orderNumber: order.order_number,
        },
      });

      return NextResponse.json({
        success: true,
        checkoutUrl: checkout.checkoutUrl,
        orderNumber: order.order_number,
        paymentReference,
      });
    } catch (paymentError) {
      await sql`
        WITH order_lines AS MATERIALIZED (
          SELECT
            oi.variant_id,
            SUM(oi.quantity)::integer AS quantity
          FROM public.order_items oi
          WHERE oi.order_id = ${order.id}
          GROUP BY oi.variant_id
        ),

        inventory_before AS MATERIALIZED (
          SELECT
            i.variant_id,
            i.quantity_on_hand,
            i.quantity_reserved,
            lines.quantity
          FROM public.inventory i
          INNER JOIN order_lines lines
            ON lines.variant_id = i.variant_id
          FOR UPDATE OF i
        ),

        released AS (
          UPDATE public.inventory i
          SET
            quantity_reserved =
              i.quantity_reserved - b.quantity,
            updated_at = NOW()
          FROM inventory_before b
          WHERE i.variant_id = b.variant_id
            AND b.quantity_reserved >= b.quantity

            AND (
              SELECT COUNT(*) FROM inventory_before
            ) = (
              SELECT COUNT(*) FROM order_lines
            )

            AND (
              SELECT COUNT(*)
              FROM inventory_before checked
              WHERE checked.quantity_reserved >= checked.quantity
            ) = (
              SELECT COUNT(*) FROM order_lines
            )

          RETURNING
            i.variant_id,
            i.quantity_on_hand,
            i.quantity_reserved,
            b.quantity,
            b.quantity_on_hand AS old_on_hand,
            b.quantity_reserved AS old_reserved
        ),

        movements AS (
          INSERT INTO public.inventory_movements (
            variant_id,
            movement_type,
            quantity_on_hand_delta,
            quantity_reserved_delta,
            quantity_on_hand_before,
            quantity_on_hand_after,
            quantity_reserved_before,
            quantity_reserved_after,
            reference,
            notes
          )

          SELECT
            r.variant_id,
            'reservation_release',
            0,
            -r.quantity,
            r.old_on_hand,
            r.quantity_on_hand,
            r.old_reserved,
            r.quantity_reserved,
            ${order.order_number},
            'Reservation released because Monnify checkout initialization failed.'

          FROM released r

          RETURNING id
        ),

        cancelled AS (
          UPDATE public.orders
          SET
            order_status = 'cancelled',
            payment_status = 'failed',
            cancelled_at = NOW(),
            updated_at = NOW()
          WHERE id = ${order.id}
            AND payment_status = 'pending'

          RETURNING id
        ),

        failed_payment AS (
          UPDATE public.order_payments
          SET
            payment_status = 'failed',
            updated_at = NOW()
          WHERE order_id = ${order.id}
            AND provider_reference = ${paymentReference}
            AND payment_status = 'pending'

          RETURNING order_id
        ),

        history_rows AS (
          SELECT
            id AS order_id,
            'order' AS status_type,
            'pending' AS previous_status,
            'cancelled' AS new_status,
            'Monnify checkout initialization failed.' AS note
          FROM cancelled

          UNION ALL

          SELECT
            order_id,
            'payment',
            'pending',
            'failed',
            'Monnify checkout initialization failed.'
          FROM failed_payment
        )

        INSERT INTO public.order_status_history (
          order_id,
          status_type,
          previous_status,
          new_status,
          note
        )

        SELECT
          order_id,
          status_type,
          previous_status,
          new_status,
          note
        FROM history_rows
      `;

      console.error("Monnify initialization failed:", paymentError);

      return NextResponse.json(
        {
          error:
            "We could not start your payment. Your stock reservation has been released. Please try again.",
        },
        { status: 502 }
      );
    }
  } catch (error) {
    console.error("Checkout initialization error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to initialize checkout.",
      },
      { status: 400 }
    );
  }
}
