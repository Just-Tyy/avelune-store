
import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

import CollectionsManager, {
  type AdminCollection,
} from "@/components/admin/CollectionsManager";

export const instant = false;

export default async function CollectionsPage() {
  await requireAdmin();

  const rows = await sql`
    SELECT
      c.slug,
      c.name,
      c.description,
      c.image_url,
      c.sort_order,
      c.is_active,
      c.created_at,
      c.updated_at,

      COUNT(p.sku) FILTER (
        WHERE p.deleted_at IS NULL
      )::int AS product_count

    FROM public.collections AS c

    LEFT JOIN public.products AS p
      ON p.collection_slug = c.slug
      AND p.deleted_at IS NULL

    WHERE c.deleted_at IS NULL

    GROUP BY
      c.slug,
      c.name,
      c.description,
      c.image_url,
      c.sort_order,
      c.is_active,
      c.created_at,
      c.updated_at

    ORDER BY
      c.sort_order ASC,
      c.created_at DESC
  `;

  const collections: AdminCollection[] = Array.isArray(rows)
    ? (rows as AdminCollection[])
    : [];

  return <CollectionsManager collections={collections} />;
}
