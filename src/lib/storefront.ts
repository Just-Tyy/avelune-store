
import { sql } from "@/lib/db";

export type Collection = {
  slug: string;
  name: string;
  description: string | null;
  sortOrder: number;
  representativeImage: string | null;
  representativeAlt: string | null;
};

export type ProductImage = {
  viewType: string;
  imagePath: string;
  altText: string;
  sortOrder: number;
};

export type ProductVariant = {
  id: string;
  variantSku: string | null;
  size: string | null;
  color: string | null;
  priceOverride: string | null;
  availableQuantity: number;
  isActive: boolean;
};

export type Product = {
  sku: string;
  slug: string;
  name: string;
  collectionSlug: string;
  collectionName: string;
  category: string;
  description: string | null;
  materialDetails: string | null;
  basePrice: string | null;
  currency: string | null;
  featured: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
};

type ProductQueryOptions = {
  collectionSlug?: string;
  featuredOnly?: boolean;
  productSlug?: string;
  searchQuery?: string;
  sortBy?: "featured" | "price-asc" | "price-desc" | "name";
  limit?: number;
};

/**
 * Retrieve published products with images and variants.
 */
async function queryPublishedProducts(
  options: ProductQueryOptions = {}
): Promise<Product[]> {
  const {
    collectionSlug = null,
    featuredOnly = false,
    productSlug = null,
    searchQuery = null,
    sortBy = "featured",
    limit = 50,
  } = options;

  const safeLimit = Math.max(1, Math.min(limit, 100));

  const rows = await sql`
    SELECT
      p.sku,
      p.slug,
      p.name,
      p.collection_slug AS "collectionSlug",
      c.name AS "collectionName",
      p.category,
      p.description,
      p.material_details AS "materialDetails",
      p.base_price::text AS "basePrice",
      p.currency,
      p.featured,

      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'viewType', pi.view_type,
              'imagePath', pi.image_path,
              'altText', pi.alt_text,
              'sortOrder', pi.sort_order
            )
            ORDER BY pi.sort_order
          )
          FROM product_images pi
          WHERE pi.product_sku = p.sku
        ),
        '[]'::json
      ) AS images,

      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', pv.id::text,
              'variantSku', pv.variant_sku,
              'size', pv.size,
              'color', pv.color,
              'priceOverride', pv.price_override::text,
              'availableQuantity',
                GREATEST(
                  COALESCE(i.quantity_on_hand, 0)
                  - COALESCE(i.quantity_reserved, 0),
                  0
                ),
              'isActive', pv.is_active
            )
            ORDER BY pv.size NULLS FIRST, pv.color NULLS FIRST
          )
          FROM product_variants pv
          LEFT JOIN inventory i
            ON i.variant_id = pv.id
          WHERE pv.product_sku = p.sku
            AND pv.is_active = true
        ),
        '[]'::json
      ) AS variants

    FROM products p

    INNER JOIN collections c
      ON c.slug = p.collection_slug

    WHERE p.status = 'active'
      AND c.is_active = true
      AND p.deleted_at IS NULL
      AND c.deleted_at IS NULL

      AND (
        ${collectionSlug}::text IS NULL
        OR p.collection_slug = ${collectionSlug}
      )

      AND (
        ${featuredOnly}::boolean = false
        OR p.featured = true
      )

      AND (
        ${productSlug}::text IS NULL
        OR p.slug = ${productSlug}
      )

      AND (
        ${searchQuery}::text IS NULL
        OR p.name ILIKE '%' || ${searchQuery} || '%'
        OR p.category ILIKE '%' || ${searchQuery} || '%'
        OR p.description ILIKE '%' || ${searchQuery} || '%'
        OR c.name ILIKE '%' || ${searchQuery} || '%'
      )

    ORDER BY
      CASE WHEN ${sortBy} = 'price-asc' THEN p.base_price END ASC NULLS LAST,
      CASE WHEN ${sortBy} = 'price-desc' THEN p.base_price END DESC NULLS LAST,
      CASE WHEN ${sortBy} = 'name' THEN p.name END ASC,
      CASE WHEN ${sortBy} = 'featured' AND p.featured THEN 0 ELSE 1 END,
      p.sort_order ASC,
      p.name ASC

    LIMIT ${safeLimit};
  `;

  return rows as unknown as Product[];
}

/**
 * Retrieve all active collections with representative images.
 */
export async function getCollections(): Promise<Collection[]> {
  const rows = await sql`
    SELECT
      c.slug,
      c.name,
      c.description,
      c.sort_order AS "sortOrder",
      representative.image_path AS "representativeImage",
      representative.alt_text AS "representativeAlt"

    FROM collections c

    LEFT JOIN LATERAL (
      SELECT
        pi.image_path,
        pi.alt_text

      FROM products p

      INNER JOIN product_images pi
        ON pi.product_sku = p.sku
       AND pi.view_type = 'front'

      WHERE p.collection_slug = c.slug
        AND p.status = 'active'
        AND p.deleted_at IS NULL

      ORDER BY p.sort_order ASC

      LIMIT 1
    ) representative ON true

    WHERE c.is_active = true
      AND c.deleted_at IS NULL

    ORDER BY c.sort_order ASC;
  `;

  return rows as unknown as Collection[];
}

/**
 * Retrieve published products.
 * Optionally filter by collection.
 */
export async function getPublishedProducts(
  collectionSlug?: string
): Promise<Product[]> {
  return queryPublishedProducts({ collectionSlug });
}

/**
 * Retrieve the active storefront catalogue with optional search, collection,
 * and sort filters. The limit is bounded inside queryPublishedProducts.
 */
export async function getShopProducts(options: {
  collectionSlug?: string;
  searchQuery?: string;
  sortBy?: "featured" | "price-asc" | "price-desc" | "name";
} = {}): Promise<Product[]> {
  const searchQuery = options.searchQuery?.trim().slice(0, 100) || undefined;

  return queryPublishedProducts({
    collectionSlug: options.collectionSlug,
    searchQuery,
    sortBy: options.sortBy ?? "featured",
    limit: 100,
  });
}

/**
 * Retrieve featured published products.
 */
export async function getFeaturedProducts(
  limit = 8
): Promise<Product[]> {
  return queryPublishedProducts({
    featuredOnly: true,
    limit,
  });
}

/**
 * Retrieve one published product using its slug.
 */
export async function getProductBySlug(
  slug: string
): Promise<Product | null> {
  const products = await queryPublishedProducts({
    productSlug: slug,
    limit: 1,
  });

  return products[0] ?? null;
}
