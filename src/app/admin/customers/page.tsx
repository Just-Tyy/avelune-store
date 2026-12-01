
import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

import CustomersTable, {
  type AdminCustomer,
  type CustomerSummary,
} from "@/components/admin/CustomersTable";

export const instant = false;

export default async function CustomersPage() {
  await requireAdmin();

  const [summaryRows, customerRows] = await Promise.all([
    // Customer overview
    sql`
      SELECT
        COUNT(*)::int AS total_customers,

        COUNT(*) FILTER (
          WHERE created_at >= NOW() - INTERVAL '30 days'
        )::int AS new_customers,

        (
          SELECT COUNT(*)::int
          FROM (
            SELECT customer_id
            FROM public.orders
            WHERE customer_id IS NOT NULL
            GROUP BY customer_id
            HAVING COUNT(*) > 1
          ) AS repeat_customers
        ) AS returning_customers

      FROM public.customers
    `,

    // Customer directory and paid spending by currency
    sql`
      SELECT
        c.id::text AS id,
        COALESCE(c.first_name, '') AS first_name,
        COALESCE(c.last_name, '') AS last_name,
        c.email,
        c.phone,
        c.created_at,

        COUNT(DISTINCT o.id)::int AS total_orders,

        COALESCE(
          spending.currency_totals,
          '[]'::jsonb
        ) AS spend_by_currency

      FROM public.customers AS c

      LEFT JOIN public.orders AS o
        ON o.customer_id = c.id

      LEFT JOIN LATERAL (
        SELECT
          jsonb_agg(
            jsonb_build_object(
              'currency', totals.currency,
              'amount', totals.amount
            )
            ORDER BY totals.currency
          ) AS currency_totals

        FROM (
          SELECT
            UPPER(BTRIM(currency)) AS currency,
            SUM(grand_total)::text AS amount

          FROM public.orders

          WHERE customer_id = c.id
            AND payment_status = 'paid'
            AND NULLIF(BTRIM(currency), '') IS NOT NULL

          GROUP BY UPPER(BTRIM(currency))
        ) AS totals
      ) AS spending ON true

      GROUP BY
        c.id,
        spending.currency_totals

      ORDER BY
        c.created_at DESC,
        c.id DESC
    `,
  ]);

  const summary = (
    Array.isArray(summaryRows) ? summaryRows[0] : null
  ) as CustomerSummary;

  const customers: AdminCustomer[] = Array.isArray(customerRows)
    ? (customerRows as AdminCustomer[])
    : [];

  return (
    <CustomersTable
      summary={summary}
      customers={customers}
    />
  );
}
