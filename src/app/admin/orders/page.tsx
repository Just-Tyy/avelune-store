
import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

import OrdersTable, {
  type AdminOrder,
  type OrdersSummary,
  type CurrencyRevenue,
} from "@/components/admin/OrdersTable";

export const instant = false;

export default async function OrdersPage() {
  await requireAdmin();

  const [summaryRows, orderRows, currencyRevenueRows] =
    await Promise.all([
      // Order summary
      sql`
        SELECT
          COUNT(*)::int AS total_orders,

          COUNT(*) FILTER (
            WHERE order_status = 'pending'
          )::int AS pending_orders,

          COUNT(*) FILTER (
            WHERE order_status IN ('confirmed', 'processing')
          )::int AS processing_orders,

          COUNT(*) FILTER (
            WHERE order_status = 'completed'
          )::int AS completed_orders

        FROM public.orders
      `,

      // Individual orders
      sql`
        SELECT
          o.id::text AS id,
          o.order_number,
          o.customer_name_snapshot AS customer_name,
          o.customer_email_snapshot AS customer_email,
          UPPER(BTRIM(o.currency)) AS currency,
          o.grand_total AS total_amount,
          o.order_status,
          o.payment_status,
          o.fulfilment_status,
          o.created_at,

          COUNT(DISTINCT oi.id)::int AS item_count,

          payment.payment_method

        FROM public.orders AS o

        LEFT JOIN public.order_items AS oi
          ON oi.order_id = o.id

        LEFT JOIN LATERAL (
          SELECT
            op.payment_method
          FROM public.order_payments AS op
          WHERE op.order_id = o.id
          ORDER BY op.created_at DESC, op.id DESC
          LIMIT 1
        ) AS payment ON true

        GROUP BY
          o.id,
          payment.payment_method

        ORDER BY
          o.created_at DESC,
          o.id DESC
      `,

      // Paid revenue grouped by recorded currency
      sql`
        SELECT
          UPPER(BTRIM(currency)) AS currency,
          COALESCE(SUM(grand_total), 0)::text AS amount

        FROM public.orders

        WHERE payment_status = 'paid'
          AND NULLIF(BTRIM(currency), '') IS NOT NULL

        GROUP BY UPPER(BTRIM(currency))

        ORDER BY UPPER(BTRIM(currency)) ASC
      `,
    ]);

  const summary = (
    Array.isArray(summaryRows) ? summaryRows[0] : null
  ) as OrdersSummary;

  const orders: AdminOrder[] = Array.isArray(orderRows)
    ? (orderRows as AdminOrder[])
    : [];

  const paidRevenueByCurrency: CurrencyRevenue[] =
    Array.isArray(currencyRevenueRows)
      ? (currencyRevenueRows as CurrencyRevenue[])
      : [];

  return (
    <OrdersTable
      summary={summary}
      orders={orders}
      paidRevenueByCurrency={paidRevenueByCurrency}
    />
  );
}
