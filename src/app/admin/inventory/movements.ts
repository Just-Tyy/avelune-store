"use server";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

type MovementPeriod = "month" | "all";

export async function getInventoryMovements(
  movementType: string,
  period: MovementPeriod
) {
  await requireAdmin();

  const normalizedType = movementType.trim().toLowerCase();

  if (!/^[a-z][a-z0-9_-]{0,63}$/.test(normalizedType)) {
    throw new Error("Invalid inventory movement type.");
  }

  if (period !== "month" && period !== "all") {
    throw new Error("Invalid inventory movement period.");
  }

  const movements =
    period === "month"
      ? await sql`
          SELECT
            im.id::text AS id,
            im.movement_type,
            im.quantity_on_hand_delta,
            im.quantity_reserved_delta,
            im.quantity_on_hand_before,
            im.quantity_on_hand_after,
            im.quantity_reserved_before,
            im.quantity_reserved_after,
            im.reference,
            im.notes,
            im.created_at::text AS created_at,
            p.name AS product_name,
            COALESCE(
              NULLIF(pv.variant_sku, ''),
              p.sku
            ) AS sku,
            pv.size,
            pv.color
          FROM public.inventory_movements im
          INNER JOIN public.product_variants pv
            ON pv.id = im.variant_id
          INNER JOIN public.products p
            ON p.sku = pv.product_sku
          WHERE im.movement_type = ${normalizedType}
            AND im.created_at >= (
              date_trunc(
                'month',
                NOW() AT TIME ZONE 'Africa/Lagos'
              ) AT TIME ZONE 'Africa/Lagos'
            )
            AND im.created_at <= NOW()
          ORDER BY im.created_at DESC, im.id DESC
        `
      : await sql`
          SELECT
            im.id::text AS id,
            im.movement_type,
            im.quantity_on_hand_delta,
            im.quantity_reserved_delta,
            im.quantity_on_hand_before,
            im.quantity_on_hand_after,
            im.quantity_reserved_before,
            im.quantity_reserved_after,
            im.reference,
            im.notes,
            im.created_at::text AS created_at,
            p.name AS product_name,
            COALESCE(
              NULLIF(pv.variant_sku, ''),
              p.sku
            ) AS sku,
            pv.size,
            pv.color
          FROM public.inventory_movements im
          INNER JOIN public.product_variants pv
            ON pv.id = im.variant_id
          INNER JOIN public.products p
            ON p.sku = pv.product_sku
          WHERE im.movement_type = ${normalizedType}
          ORDER BY im.created_at DESC, im.id DESC
        `;

  return movements;
}