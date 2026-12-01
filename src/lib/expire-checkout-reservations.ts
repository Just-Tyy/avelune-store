import "server-only";

import { sql } from "@/lib/db";
import { verifyMonnifyTransaction } from "@/lib/monnify";

const RESERVATION_MINUTES = 45;

const TERMINAL_UNPAID_STATUSES = new Set([
  "EXPIRED",
  "FAILED",
  "CANCELLED",
]);

type PendingReservation = {
  id: number;
  order_number: string;
  payment_reference: string;
};

export async function expireCheckoutReservations() {
  const candidates = await sql`
    SELECT
      o.id,
      o.order_number,
      op.provider_reference AS payment_reference
    FROM public.orders o
    INNER JOIN public.order_payments op
      ON op.order_id = o.id
    WHERE o.order_status = 'pending'
      AND o.payment_status = 'pending'
      AND op.payment_status = 'pending'
      AND op.payment_provider = 'monnify'
      AND op.provider_reference IS NOT NULL
      AND o.created_at <= NOW() -
        (${RESERVATION_MINUTES} * INTERVAL '1 minute')
    ORDER BY o.created_at ASC
    LIMIT 100
  `;

  let examined = 0;
  let released = 0;
  let skipped = 0;

  for (const candidate of candidates as PendingReservation[]) {
    examined++;

    let providerStatus: string;

    try {
      const verification = await verifyMonnifyTransaction(
        candidate.payment_reference
      );

      providerStatus = String(
        verification.paymentStatus ?? ""
      ).trim().toUpperCase();
    } catch (error) {
      // A verification error must never release customer stock.
      console.error(
        `Could not verify expired checkout ${candidate.order_number}:`,
        error
      );

      skipped++;
      continue;
    }

    // Only release stock after Monnify confirms a terminal
    // unpaid state. PENDING, PAID and unknown states are untouched.
    if (!TERMINAL_UNPAID_STATUSES.has(providerStatus)) {
      skipped++;
      continue;
    }

    const result = await sql`
      WITH target AS MATERIALIZED (
        SELECT
          o.id AS order_id,
          o.order_number,
          op.id AS payment_id
        FROM public.orders o
        INNER JOIN public.order_payments op
          ON op.order_id = o.id
        WHERE o.id = ${candidate.id}
          AND op.provider_reference =
            ${candidate.payment_reference}
          AND op.payment_provider = 'monnify'
          AND o.order_status = 'pending'
          AND o.payment_status = 'pending'
          AND op.payment_status = 'pending'
          AND o.created_at <= NOW() -
            (${RESERVATION_MINUTES} * INTERVAL '1 minute')
        FOR UPDATE OF o, op
      ),

      order_lines AS MATERIALIZED (
        SELECT
          oi.variant_id,
          SUM(oi.quantity)::integer AS quantity
        FROM public.order_items oi
        INNER JOIN target t
          ON t.order_id = oi.order_id
        GROUP BY oi.variant_id
      ),

      inventory_before AS MATERIALIZED (
        SELECT
          i.variant_id,
          i.quantity_on_hand,
          i.quantity_reserved,
          ol.quantity
        FROM public.inventory i
        INNER JOIN order_lines ol
          ON ol.variant_id = i.variant_id
        FOR UPDATE OF i
      ),

      released_inventory AS (
        UPDATE public.inventory i
        SET
          quantity_reserved =
            i.quantity_reserved - b.quantity,
          updated_at = NOW()
        FROM inventory_before b
        WHERE i.variant_id = b.variant_id
          AND b.quantity_reserved >= b.quantity

          AND (
            SELECT COUNT(*) FROM order_lines
          ) > 0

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

      release_movements AS (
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
          t.order_number,
          'Stock released because Monnify confirmed the unpaid transaction had expired.'
        FROM released_inventory r
        CROSS JOIN target t
        RETURNING id
      ),

      cancelled_order AS (
        UPDATE public.orders o
        SET
          order_status = 'cancelled',
          payment_status = 'failed',
          cancelled_at = NOW(),
          updated_at = NOW()
        FROM target t
        WHERE o.id = t.order_id
          AND (
            SELECT COUNT(*) FROM release_movements
          ) = (
            SELECT COUNT(*) FROM order_lines
          )
        RETURNING o.id, o.order_number
      ),

      failed_payment AS (
        UPDATE public.order_payments op
        SET
          payment_status = 'failed',
          failure_reason =
            'Monnify transaction expired before payment was completed.',
          updated_at = NOW()
        FROM cancelled_order co
        WHERE op.order_id = co.id
          AND op.provider_reference =
            ${candidate.payment_reference}
          AND op.payment_status = 'pending'
        RETURNING op.order_id
      ),

      history AS (
        INSERT INTO public.order_status_history (
          order_id,
          status_type,
          previous_status,
          new_status,
          note
        )
        SELECT
          fp.order_id,
          h.status_type,
          'pending',
          h.new_status,
          h.note
        FROM failed_payment fp
        CROSS JOIN (
          VALUES
            (
              'order',
              'cancelled',
              'Order cancelled after Monnify confirmed that the unpaid checkout had expired.'
            ),
            (
              'payment',
              'failed',
              'Monnify confirmed that the payment transaction had expired.'
            )
        ) AS h(status_type, new_status, note)
        RETURNING id
      )

      SELECT
        co.id,
        co.order_number
      FROM cancelled_order co
      INNER JOIN failed_payment fp
        ON fp.order_id = co.id
    `;

    if (result.length > 0) {
      released++;
    } else {
      // The order may have been paid, cancelled or otherwise
      // changed while the provider verification was running.
      skipped++;
    }
  }

  return {
    examined,
    released,
    skipped,
  };
}