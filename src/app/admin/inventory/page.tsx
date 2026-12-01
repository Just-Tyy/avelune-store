
import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

import InventoryTable, {
  type InventoryRow,
  type InventoryMovement,
  type InventoryMovementSummary,
} from "@/components/admin/InventoryTable";

export const instant = false;

type InventoryMetrics = {
  total_variants: number;
  total_on_hand: number;
  total_reserved: number;
  low_stock: number;
  out_of_stock: number;
  untracked: number;
  needs_setup: number;
};

type InventoryPageProps = {
  searchParams: Promise<{
    filter?: string;
    movement?: string;
  }>;
};

export default async function InventoryPage({
  searchParams,
}: InventoryPageProps) {
  await requireAdmin();

  const params = await searchParams;

  const initialStockFilter =
    params.filter === "low" ? "low" : "all";

  const selectedMovementId =
    typeof params.movement === "string"
      ? params.movement.trim().slice(0, 128)
      : "";

  const [
    metricsResult,
    inventoryResult,
    movementsResult,
    movementSummaryResult,
    selectedMovementResult,
  ] = await Promise.all([
    sql`
      SELECT
        COUNT(*) FILTER (
          WHERE pv.is_tracked = true
        )::int AS total_variants,

        COALESCE(
          SUM(i.quantity_on_hand) FILTER (
            WHERE pv.is_tracked = true
              AND i.id IS NOT NULL
          ),
          0
        )::int AS total_on_hand,

        COALESCE(
          SUM(i.quantity_reserved) FILTER (
            WHERE pv.is_tracked = true
              AND i.id IS NOT NULL
          ),
          0
        )::int AS total_reserved,

        COUNT(*) FILTER (
          WHERE pv.is_tracked = true
            AND i.id IS NOT NULL
            AND (i.quantity_on_hand - i.quantity_reserved)
              <= i.reorder_threshold
            AND (i.quantity_on_hand - i.quantity_reserved) > 0
        )::int AS low_stock,

        COUNT(*) FILTER (
          WHERE pv.is_tracked = true
            AND i.id IS NOT NULL
            AND (i.quantity_on_hand - i.quantity_reserved) <= 0
        )::int AS out_of_stock,

        COUNT(*) FILTER (
          WHERE pv.is_tracked = false
        )::int AS untracked,

        COUNT(*) FILTER (
          WHERE pv.is_tracked = true
            AND i.id IS NULL
        )::int AS needs_setup

      FROM public.product_variants pv
      LEFT JOIN public.inventory i
        ON i.variant_id = pv.id
      WHERE pv.is_active = true
        AND EXISTS (
          SELECT 1
          FROM public.products p
          WHERE p.sku = pv.product_sku
            AND p.deleted_at IS NULL
        )
    `,

    sql`
      SELECT
        pv.id::text AS id,
        p.name AS product_name,
        p.sku AS product_sku,
        COALESCE(
          NULLIF(pv.variant_sku, ''),
          p.sku
        ) AS sku,
        pv.size,
        pv.color,
        pv.is_tracked AS is_tracked,

        COALESCE(i.quantity_on_hand, 0)::int
          AS quantity_on_hand,

        COALESCE(i.quantity_reserved, 0)::int
          AS quantity_reserved,

        (
          COALESCE(i.quantity_on_hand, 0)
          - COALESCE(i.quantity_reserved, 0)
        )::int AS quantity_available,

        COALESCE(i.reorder_threshold, 0)::int
          AS reorder_threshold,

        CASE
          WHEN pv.is_tracked = false THEN 'untracked'
          WHEN i.id IS NULL THEN 'setup'
          WHEN (
            i.quantity_on_hand - i.quantity_reserved
          ) <= 0 THEN 'out'
          WHEN (
            i.quantity_on_hand - i.quantity_reserved
          ) <= i.reorder_threshold THEN 'low'
          ELSE 'healthy'
        END AS stock_status,

        i.updated_at::text AS updated_at

      FROM public.product_variants pv
      INNER JOIN public.products p
        ON p.sku = pv.product_sku
      LEFT JOIN public.inventory i
        ON i.variant_id = pv.id
      WHERE pv.is_active = true
        AND p.deleted_at IS NULL

      ORDER BY
        CASE
          WHEN pv.is_tracked = true AND i.id IS NULL THEN 1
          WHEN pv.is_tracked = true
            AND (i.quantity_on_hand - i.quantity_reserved) <= 0 THEN 2
          WHEN pv.is_tracked = true
            AND (i.quantity_on_hand - i.quantity_reserved)
              <= i.reorder_threshold THEN 3
          WHEN pv.is_tracked = false THEN 5
          ELSE 4
        END,
        p.name ASC,
        pv.color ASC NULLS LAST,
        pv.size ASC NULLS LAST
    `,

    sql`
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

      ORDER BY im.created_at DESC, im.id DESC
      LIMIT 8
    `,

    sql`
      SELECT
        COALESCE(
          SUM(
            CASE
              WHEN movement_type = 'restock'
                AND quantity_on_hand_delta > 0
              THEN quantity_on_hand_delta
              ELSE 0
            END
          ), 0
        )::int AS all_restocked,

        COALESCE(
          SUM(
            CASE
              WHEN movement_type = 'return'
                AND quantity_on_hand_delta > 0
              THEN quantity_on_hand_delta
              ELSE 0
            END
          ), 0
        )::int AS all_returned,

        COALESCE(
          SUM(
            CASE
              WHEN movement_type = 'damage'
                AND quantity_on_hand_delta < 0
              THEN ABS(quantity_on_hand_delta)
              ELSE 0
            END
          ), 0
        )::int AS all_damaged,

        COALESCE(
          SUM(
            CASE
              WHEN movement_type = 'adjustment'
              THEN ABS(quantity_on_hand_delta)
              ELSE 0
            END
          ), 0
        )::int AS all_adjustments,

        COALESCE(
          SUM(
            CASE
              WHEN movement_type = 'restock'
                AND quantity_on_hand_delta > 0
                AND created_at >= (
                  date_trunc(
                    'month',
                    NOW() AT TIME ZONE 'Africa/Lagos'
                  ) AT TIME ZONE 'Africa/Lagos'
                )
                AND created_at <= NOW()
              THEN quantity_on_hand_delta
              ELSE 0
            END
          ), 0
        )::int AS month_restocked,

        COALESCE(
          SUM(
            CASE
              WHEN movement_type = 'return'
                AND quantity_on_hand_delta > 0
                AND created_at >= (
                  date_trunc(
                    'month',
                    NOW() AT TIME ZONE 'Africa/Lagos'
                  ) AT TIME ZONE 'Africa/Lagos'
                )
                AND created_at <= NOW()
              THEN quantity_on_hand_delta
              ELSE 0
            END
          ), 0
        )::int AS month_returned,

        COALESCE(
          SUM(
            CASE
              WHEN movement_type = 'damage'
                AND quantity_on_hand_delta < 0
                AND created_at >= (
                  date_trunc(
                    'month',
                    NOW() AT TIME ZONE 'Africa/Lagos'
                  ) AT TIME ZONE 'Africa/Lagos'
                )
                AND created_at <= NOW()
              THEN ABS(quantity_on_hand_delta)
              ELSE 0
            END
          ), 0
        )::int AS month_damaged,

        COALESCE(
          SUM(
            CASE
              WHEN movement_type = 'adjustment'
                AND created_at >= (
                  date_trunc(
                    'month',
                    NOW() AT TIME ZONE 'Africa/Lagos'
                  ) AT TIME ZONE 'Africa/Lagos'
                )
                AND created_at <= NOW()
              THEN ABS(quantity_on_hand_delta)
              ELSE 0
            END
          ), 0
        )::int AS month_adjustments

      FROM public.inventory_movements
    `,

    selectedMovementId
      ? sql`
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

          WHERE im.id::text = ${selectedMovementId}
          LIMIT 1
        `
      : Promise.resolve([]),
  ]);

  const metrics = metricsResult[0] as InventoryMetrics;
  const inventory = inventoryResult as InventoryRow[];
  const movements = movementsResult as InventoryMovement[];

  const selectedMovement =
    (selectedMovementResult[0] as InventoryMovement | undefined) ?? null;

  const summary = movementSummaryResult[0] as {
    all_restocked: number;
    all_returned: number;
    all_damaged: number;
    all_adjustments: number;
    month_restocked: number;
    month_returned: number;
    month_damaged: number;
    month_adjustments: number;
  };

  const movementSummary: InventoryMovementSummary = {
    month: {
      restocked: Number(summary.month_restocked),
      returned: Number(summary.month_returned),
      damaged: Number(summary.month_damaged),
      adjustments: Number(summary.month_adjustments),
    },
    all: {
      restocked: Number(summary.all_restocked),
      returned: Number(summary.all_returned),
      damaged: Number(summary.all_damaged),
      adjustments: Number(summary.all_adjustments),
    },
  };

  return (
    <div className="admin-inventory-page">
      <div className="admin-inventory-heading">
        <div>
          <div className="admin-inventory-eyebrow">
            OPERATIONS <span>/</span> INVENTORY
          </div>

          <h1>Inventory</h1>

          <p>
            Monitor stock levels, availability and inventory activity
            across your product variants.
          </p>
        </div>

        <div className="admin-inventory-heading-meta">
          <span className="admin-inventory-live-dot" />
          <span>LIVE STOCK OVERVIEW</span>
        </div>
      </div>

      <InventoryTable
        inventory={inventory}
        movements={movements}
        movementSummary={movementSummary}
        totalVariants={Number(metrics.total_variants)}
        totalOnHand={Number(metrics.total_on_hand)}
        totalReserved={Number(metrics.total_reserved)}
        lowStock={Number(metrics.low_stock)}
        untracked={Number(metrics.untracked)}
        needsSetup={Number(metrics.needs_setup)}
        outOfStock={Number(metrics.out_of_stock)}
        initialStockFilter={initialStockFilter}
        selectedMovement={selectedMovement}
      />
    </div>
  );
}
