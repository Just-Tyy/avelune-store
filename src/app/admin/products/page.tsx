
import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

import ProductsTable, {
  type AdminProduct,
  type AdminVariant,
} from "@/components/admin/ProductsTable";

export const instant = false;

type ProductsPageProps = {
  searchParams: Promise<{
    view?: string;
  }>;
};

export default async function ProductsPage({
  searchParams,
}: ProductsPageProps) {
  const admin = await requireAdmin();

  const canManage =
    admin.role === "owner" || admin.role === "admin";

  const params = await searchParams;
  const view = params.view === "variants" ? "variants" : "products";

  if (view === "variants") {
    const variantRows = await sql`
      SELECT
        pv.id::text AS id,
        pv.product_sku,
        COALESCE(
          NULLIF(pv.variant_sku, ''),
          p.sku
        ) AS variant_sku,
        p.name AS product_name,
        p.slug AS product_slug,
        pv.size,
        pv.color,
        pv.is_tracked,
        i.quantity_on_hand,
        i.quantity_reserved,
        i.reorder_threshold

      FROM public.product_variants AS pv

      INNER JOIN public.products AS p
        ON p.sku = pv.product_sku

      LEFT JOIN public.inventory AS i
        ON i.variant_id = pv.id

      WHERE pv.is_active = true
        AND p.deleted_at IS NULL

      ORDER BY
        p.name ASC,
        pv.size ASC NULLS LAST,
        pv.color ASC NULLS LAST,
        pv.id ASC
    `;

    const variants: AdminVariant[] = Array.isArray(variantRows)
      ? (variantRows as AdminVariant[])
      : [];

    return (
      <ProductsTable
        view="variants"
        variants={variants}
      />
    );
  }

  const rows = await sql`
    SELECT
      p.sku,
      p.slug,
      p.name,
      p.collection_slug,
      c.name AS collection_name,
      p.category,
      p.base_price,
      p.currency,
      p.status,
      p.featured,
      p.updated_at,

      (
        SELECT pi.image_path
        FROM public.product_images AS pi
        WHERE pi.product_sku = p.sku
        ORDER BY
          pi.sort_order ASC,
          pi.created_at ASC
        LIMIT 1
      ) AS image_path,

      (
        SELECT COUNT(*)::int
        FROM public.product_variants AS pv
        WHERE pv.product_sku = p.sku
          AND pv.is_active = true
      ) AS active_variant_count

    FROM public.products AS p

    LEFT JOIN public.collections AS c
      ON c.slug = p.collection_slug
      AND c.deleted_at IS NULL

    WHERE p.deleted_at IS NULL

    ORDER BY
      p.sort_order ASC,
      p.created_at DESC
  `;

  const products: AdminProduct[] = Array.isArray(rows)
    ? (rows as AdminProduct[])
    : [];

  return (
    <ProductsTable
      view="products"
      products={products}
      canManage={canManage}
    />
  );
}
