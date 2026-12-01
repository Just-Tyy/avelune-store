
import "server-only";

import { sql } from "@/lib/db";
import { verifyMonnifyTransaction } from "@/lib/monnify";

function toKobo(value: string | number): number {
  const amount = Number(value);

  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Invalid payment amount.");
  }

  return Math.round(amount * 100);
}

export async function confirmMonnifyPayment(
  paymentReference: string
) {
  if (!paymentReference.trim()) {
    throw new Error("Payment reference is required.");
  }

  const orders = await sql`
    SELECT
      o.id,
      o.order_number,
      o.order_status,
      o.payment_status AS order_payment_status,
      op.payment_status AS payment_record_status,
      op.amount::text AS expected_amount,
      op.currency
    FROM public.order_payments op
    INNER JOIN public.orders o
      ON o.id = op.order_id
    WHERE op.provider_reference = ${paymentReference}
      AND op.payment_provider = 'monnify'
      AND op.payment_method = 'monnify'
    LIMIT 1
  `;

  if (!orders.length) {
    throw new Error("Payment reference was not found.");
  }

  const order = orders[0] as {
    id: number;
    order_number: string;
    order_status: string;
    order_payment_status: string;
    payment_record_status: string;
    expected_amount: string;
    currency: string;
  };

  if (
    order.order_payment_status === "paid" &&
    order.payment_record_status === "paid"
  ) {
    return {
      success: true,
      alreadyPaid: true,
      requiresRefundReview: order.order_status === "cancelled",
      orderNumber: order.order_number,
    };
  }

  const verification =
    await verifyMonnifyTransaction(paymentReference);

  if (
    verification.paymentReference !== paymentReference ||
    verification.paymentStatus !== "PAID" ||
    verification.currencyCode !== order.currency ||
    toKobo(verification.amountPaid) !==
      toKobo(order.expected_amount)
  ) {
    return {
      success: false,
      alreadyPaid: false,
      requiresRefundReview: false,
      orderNumber: order.order_number,
      paymentStatus: verification.paymentStatus,
    };
  }

  /*
   * The database locks the order and payment rows before deciding
   * which transition is valid.
   *
   * If payment confirmation wins:
   * - reserved stock becomes a sale;
   * - the order becomes confirmed and paid.
   *
   * If cancellation wins:
   * - the order remains cancelled;
   * - the payment is recorded as paid;
   * - no stock is deducted;
   * - an internal reconciliation note and payment history
   *   are created for refund review.
   *
   * Repeated callbacks cannot deduct stock twice.
   */

  const result = await sql`
    WITH target AS MATERIALIZED (
      SELECT
        o.id AS order_id,
        o.order_number,
        o.order_status,
        op.id AS payment_id
      FROM public.orders o
      INNER JOIN public.order_payments op
        ON op.order_id = o.id
      WHERE op.provider_reference = ${paymentReference}
        AND op.payment_provider = 'monnify'
        AND op.payment_method = 'monnify'
        AND op.payment_status = 'pending'
        AND o.payment_status = 'pending'
        AND o.order_status IN ('pending', 'cancelled')
      FOR UPDATE OF o, op
    ),

    sale_lines AS MATERIALIZED (
      SELECT
        oi.variant_id,
        SUM(oi.quantity)::integer AS quantity
      FROM public.order_items oi
      INNER JOIN target t
        ON t.order_id = oi.order_id
      WHERE t.order_status = 'pending'
      GROUP BY oi.variant_id
    ),

    inventory_before AS MATERIALIZED (
      SELECT
        i.variant_id,
        i.quantity_on_hand,
        i.quantity_reserved,
        sl.quantity
      FROM public.inventory i
      INNER JOIN sale_lines sl
        ON sl.variant_id = i.variant_id
      FOR UPDATE OF i
    ),

    sale_updates AS (
      UPDATE public.inventory i
      SET
        quantity_on_hand =
          i.quantity_on_hand - b.quantity,
        quantity_reserved =
          i.quantity_reserved - b.quantity,
        updated_at = NOW()
      FROM inventory_before b
      WHERE i.variant_id = b.variant_id
        AND b.quantity_on_hand >= b.quantity
        AND b.quantity_reserved >= b.quantity
        AND (
          SELECT COUNT(*) FROM sale_lines
        ) > 0
        AND (
          SELECT COUNT(*) FROM inventory_before
        ) = (
          SELECT COUNT(*) FROM sale_lines
        )
        AND (
          SELECT COUNT(*)
          FROM inventory_before checked
          WHERE checked.quantity_on_hand >= checked.quantity
            AND checked.quantity_reserved >= checked.quantity
        ) = (
          SELECT COUNT(*) FROM sale_lines
        )
      RETURNING
        i.variant_id,
        i.quantity_on_hand,
        i.quantity_reserved,
        b.quantity,
        b.quantity_on_hand AS old_on_hand,
        b.quantity_reserved AS old_reserved
    ),

    sale_movements AS (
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
        variant_id,
        'sale',
        -quantity,
        -quantity,
        old_on_hand,
        quantity_on_hand,
        old_reserved,
        quantity_reserved,
        ${order.order_number},
        'Stock deducted after verified Monnify payment.'
      FROM sale_updates
      RETURNING id
    ),

    confirmed_order AS (
      UPDATE public.orders o
      SET
        order_status = 'confirmed',
        payment_status = 'paid',
        confirmed_at = COALESCE(o.confirmed_at, NOW()),
        updated_at = NOW()
      FROM target t
      WHERE o.id = t.order_id
        AND t.order_status = 'pending'
        AND (
          SELECT COUNT(*) FROM sale_movements
        ) = (
          SELECT COUNT(*) FROM sale_lines
        )
      RETURNING o.id, o.order_number
    ),

    paid_payment AS (
      UPDATE public.order_payments op
      SET
        payment_status = 'paid',
        paid_at = NOW(),
        updated_at = NOW()
      FROM confirmed_order co
      WHERE op.order_id = co.id
        AND op.provider_reference = ${paymentReference}
        AND op.payment_status = 'pending'
      RETURNING op.order_id
    ),

    normal_history AS (
      INSERT INTO public.order_status_history (
        order_id,
        status_type,
        previous_status,
        new_status,
        note
      )
      SELECT
        pp.order_id,
        h.status_type,
        'pending',
        h.new_status,
        h.note
      FROM paid_payment pp
      CROSS JOIN (
        VALUES
          (
            'order',
            'confirmed',
            'Monnify payment verified. Order confirmed.'
          ),
          (
            'payment',
            'paid',
            'Payment successfully verified with Monnify.'
          )
      ) AS h(status_type, new_status, note)
      RETURNING id
    ),

    late_paid_payment AS (
      UPDATE public.order_payments op
      SET
        payment_status = 'paid',
        paid_at = NOW(),
        updated_at = NOW()
      FROM target t
      WHERE op.id = t.payment_id
        AND t.order_status = 'cancelled'
        AND op.payment_status = 'pending'
      RETURNING op.order_id
    ),

    late_paid_order AS (
      UPDATE public.orders o
      SET
        payment_status = 'paid',
        internal_note = CASE
          WHEN NULLIF(BTRIM(o.internal_note), '') IS NULL
            THEN
              'REQUIRES REFUND REVIEW: Monnify confirmed payment after this order was cancelled. Stock was not deducted. Verify the transaction and process the appropriate refund.'
          ELSE
            o.internal_note
            || E'\n\n'
            || 'REQUIRES REFUND REVIEW: Monnify confirmed payment after this order was cancelled. Stock was not deducted. Verify the transaction and process the appropriate refund.'
        END,
        updated_at = NOW()
      FROM target t
      INNER JOIN late_paid_payment lp
        ON lp.order_id = t.order_id
      WHERE o.id = t.order_id
        AND t.order_status = 'cancelled'
        AND o.order_status = 'cancelled'
      RETURNING o.id, o.order_number
    ),

    late_payment_history AS (
      INSERT INTO public.order_status_history (
        order_id,
        status_type,
        previous_status,
        new_status,
        note
      )
      SELECT
        lp.order_id,
        'payment',
        'pending',
        'paid',
        'Monnify confirmed payment after order cancellation. Order remains cancelled; no stock was deducted. Refund/reconciliation review required.'
      FROM late_paid_order lp
      RETURNING id
    )

    SELECT
      co.order_number,
      FALSE AS requires_refund_review
    FROM confirmed_order co
    INNER JOIN paid_payment pp
      ON pp.order_id = co.id

    UNION ALL

    SELECT
      lo.order_number,
      TRUE AS requires_refund_review
    FROM late_paid_order lo
  `;

  if (!result.length) {
    const current = await sql`
      SELECT
        o.order_number,
        o.order_status,
        o.payment_status,
        op.payment_status AS payment_record_status
      FROM public.orders o
      INNER JOIN public.order_payments op
        ON op.order_id = o.id
      WHERE op.provider_reference = ${paymentReference}
      LIMIT 1
    `;

    if (
      current.length &&
      current[0].payment_status === "paid" &&
      current[0].payment_record_status === "paid"
    ) {
      return {
        success: true,
        alreadyPaid: true,
        requiresRefundReview:
          current[0].order_status === "cancelled",
        orderNumber: current[0].order_number,
      };
    }

    throw new Error(
      "Payment was verified, but the order could not be finalized. Please investigate the order before attempting another payment."
    );
  }

  return {
    success: true,
    alreadyPaid: false,
    requiresRefundReview:
      result[0].requires_refund_review,
    orderNumber: result[0].order_number,
  };
}
