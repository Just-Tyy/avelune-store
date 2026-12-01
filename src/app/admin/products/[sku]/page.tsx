
import { notFound, redirect } from "next/navigation";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";
import ProductEditor, {
  type ProductEditorRecord,
} from "@/components/admin/ProductEditor";

export const instant = false;

type EditProductPageProps = {
  params: Promise<{
    sku: string;
  }>;
};

export default async function EditProductPage({
  params,
}: EditProductPageProps) {
  const admin = await requireAdmin();

  if (admin.role !== "owner" && admin.role !== "admin") {
    redirect("/admin/products");
  }

  const { sku } = await params;

  const [productRows, collectionRows, variantRows, imageRows] =
    await Promise.all([
      sql`
        SELECT
          sku,
          slug,
          name,
          collection_slug,
          category,
          description,
          material_details,
          base_price::text AS base_price,
          currency,
          status,
          featured,
          sort_order
        FROM public.products
        WHERE sku = ${sku}
        LIMIT 1
      `,

      sql`
        SELECT slug, name
        FROM public.collections
        ORDER BY name ASC
      `,

      sql`
        SELECT
          id::text AS id,
          variant_sku,
          size,
          color,
          price_override::text AS price_override,
          is_active,
          is_tracked
        FROM public.product_variants
        WHERE product_sku = ${sku}
        ORDER BY
          size ASC NULLS LAST,
          color ASC NULLS LAST,
          id ASC
      `,

      sql`
        SELECT
          view_type,
          image_path,
          alt_text,
          sort_order
        FROM public.product_images
        WHERE product_sku = ${sku}
        ORDER BY sort_order ASC, id ASC
      `,
    ]);

  if (!productRows.length) {
    notFound();
  }

  const row = productRows[0];

  const product: ProductEditorRecord = {
    sku: String(row.sku),
    slug: String(row.slug),
    name: String(row.name),
    collection_slug: String(row.collection_slug),
    category: String(row.category),
    description: row.description ? String(row.description) : null,
    material_details: row.material_details
      ? String(row.material_details)
      : null,
    base_price: String(row.base_price ?? "0"),
    currency: String(row.currency ?? "NGN"),
    status: String(row.status),
    featured: Boolean(row.featured),
    sort_order: Number(row.sort_order ?? 0),

    variants: variantRows.map((variant) => ({
      id: String(variant.id),
      variant_sku: variant.variant_sku
        ? String(variant.variant_sku)
        : null,
      size: variant.size ? String(variant.size) : null,
      color: variant.color ? String(variant.color) : null,
      price_override:
        variant.price_override === null
          ? null
          : String(variant.price_override),
      is_active: Boolean(variant.is_active),
      is_tracked: Boolean(variant.is_tracked),
    })),

    images: imageRows.map((image) => ({
      view_type: String(image.view_type),
      image_path: String(image.image_path),
      alt_text: String(image.alt_text ?? ""),
      sort_order: Number(image.sort_order ?? 0),
    })),
  };

  const collections = collectionRows.map((collection) => ({
    slug: String(collection.slug),
    name: String(collection.name),
  }));

  return (
    <ProductEditor
      collections={collections}
      product={product}
    />
  );
}
