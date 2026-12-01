
import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

import DeletedItemsManager from "@/components/admin/DeletedItemsManager";

type DeletedProduct = {
  sku: string;
  slug: string;
  name: string;
  collection_slug: string;
  category: string;
  base_price: number | string | null;
  currency: string | null;
  status: string;
  featured: boolean;
  deleted_at: string | Date;
  deleted_source: string | null;
  deleted_collection_slug: string | null;
  deleted_previous_status: string | null;
  deleted_previous_featured: boolean | null;
  image_path: string | null;
};

type DeletedCollection = {
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  is_active: boolean;
  deleted_at: string | Date;
  deleted_previous_is_active: boolean | null;
  deleted_product_count: number;
};

export default async function DeletedItemsPage() {
  await requireAdmin();

  const [products, collections] = await Promise.all([
    sql`
      SELECT
        p.sku,
        p.slug,
        p.name,
        p.collection_slug,
        p.category,
        p.base_price,
        p.currency,
        p.status,
        p.featured,
        p.deleted_at,
        p.deleted_source,
        p.deleted_collection_slug,
        p.deleted_previous_status,
        p.deleted_previous_featured,
        (
          SELECT pi.image_path
          FROM public.product_images AS pi
          WHERE pi.product_sku = p.sku
          ORDER BY pi.sort_order ASC, pi.created_at ASC
          LIMIT 1
        ) AS image_path
      FROM public.products AS p
      WHERE p.deleted_at IS NOT NULL
      ORDER BY p.deleted_at DESC
    `,

    sql`
      SELECT
        c.slug,
        c.name,
        c.description,
        c.image_url,
        c.is_active,
        c.deleted_at,
        c.deleted_previous_is_active,
        (
          SELECT COUNT(*)::int
          FROM public.products AS p
          WHERE p.collection_slug = c.slug
            AND p.deleted_at IS NOT NULL
            AND p.deleted_source = 'collection'
            AND p.deleted_collection_slug = c.slug
        ) AS deleted_product_count
      FROM public.collections AS c
      WHERE c.deleted_at IS NOT NULL
      ORDER BY c.deleted_at DESC
    `,
  ]);

  return (
    <DeletedItemsManager
      products={products as DeletedProduct[]}
      collections={collections as DeletedCollection[]}
    />
  );
}
