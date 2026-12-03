
import { sql } from "@/lib/db";

import {
  convertCurrency,
  type StoreExchangeRate,
} from "@/lib/exchange-rate";

import type { DisplayCurrency } from "@/lib/store-currency";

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

type ProductSort =
  | "featured"
  | "price-asc"
  | "price-desc"
  | "name";

type ProductQueryOptions = {
  collectionSlug?: string;
  featuredOnly?: boolean;
  productSlug?: string;
  searchQuery?: string;
  sortBy?: ProductSort;
  limit?: number;
};

type CurrencySortOptions = {
  exchangeRates: StoreExchangeRate[];
  displayCurrency: DisplayCurrency;
  fallbackCurrency: string;
};

/**
 * Retrieve published products with images and variants.
 * Original database prices and currencies are never modified.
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

  // Treat an empty collection filter as no filter.
  const normalizedCollectionSlug =
    collectionSlug?.trim() || null;

  const normalizedSearchQuery =
    searchQuery?.trim() || null;

  const normalizedProductSlug =
    productSlug?.trim() || null;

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
        ${normalizedCollectionSlug}::text IS NULL
        OR p.collection_slug = ${normalizedCollectionSlug}
      )

      AND (
        ${featuredOnly}::boolean = false
        OR p.featured = true
      )

      AND (
        ${normalizedProductSlug}::text IS NULL
        OR p.slug = ${normalizedProductSlug}
      )

      AND (
        ${normalizedSearchQuery}::text IS NULL
        OR p.name ILIKE '%' || ${normalizedSearchQuery} || '%'
        OR p.category ILIKE '%' || ${normalizedSearchQuery} || '%'
        OR p.description ILIKE '%' || ${normalizedSearchQuery} || '%'
        OR c.name ILIKE '%' || ${normalizedSearchQuery} || '%'
      )

    ORDER BY
      CASE WHEN ${sortBy} = 'name' THEN p.name END ASC,
      CASE WHEN ${sortBy} = 'featured' AND p.featured THEN 0 ELSE 1 END,
      p.sort_order ASC,
      p.name ASC

    LIMIT ${safeLimit};
  `;

  return rows as unknown as Product[];
}

/**
 * Convert a product's original base price into the selected
 * display currency for accurate shop sorting.
 *
 * Returns null when a valid price or conversion is unavailable.
 */
function getConvertedSortPrice(
  product: Product,
  options: CurrencySortOptions
): number | null {
  if (
    product.basePrice === null ||
    product.basePrice.trim() === ""
  ) {
    return null;
  }

  const originalPrice = Number(product.basePrice);

  if (
    !Number.isFinite(originalPrice) ||
    originalPrice <= 0
  ) {
    return null;
  }

  const sourceCurrency = (
    product.currency?.trim() ||
    options.fallbackCurrency
  ).toUpperCase();

  try {
    const convertedPrice = convertCurrency(
      originalPrice,
      sourceCurrency,
      options.displayCurrency,
      options.exchangeRates
    );

    return Number.isFinite(convertedPrice) &&
      convertedPrice > 0
      ? convertedPrice
      : null;
  } catch {
    return null;
  }
}

/**
 * Sort products by their converted display price.
 * Products without a usable price remain at the end.
 * Original catalogue order is preserved for equal prices.
 */
function sortProductsByDisplayPrice(
  products: Product[],
  sortBy: "price-asc" | "price-desc",
  currencyOptions: CurrencySortOptions
): Product[] {
  const direction = sortBy === "price-asc" ? 1 : -1;

  return products
    .map((product, index) => ({
      product,
      index,
      price: getConvertedSortPrice(
        product,
        currencyOptions
      ),
    }))
    .sort((a, b) => {
      if (a.price === null && b.price === null) {
        return a.index - b.index;
      }

      if (a.price === null) {
        return 1;
      }

      if (b.price === null) {
        return -1;
      }

      const difference = (a.price - b.price) * direction;

      return difference !== 0
        ? difference
        : a.index - b.index;
    })
    .map((entry) => entry.product);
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
 * Retrieve the active storefront catalogue with optional search,
 * collection and sort filters.
 *
 * Price sorting uses the customer's selected display currency
 * instead of comparing mixed original database currencies.
 */
export async function getShopProducts(options: {
  collectionSlug?: string;
  searchQuery?: string;
  sortBy?: ProductSort;
  exchangeRates?: StoreExchangeRate[];
  displayCurrency?: DisplayCurrency;
  fallbackCurrency?: string;
} = {}): Promise<Product[]> {
  const searchQuery =
    options.searchQuery?.trim().slice(0, 100) || undefined;

  const collectionSlug =
    options.collectionSlug?.trim() || undefined;

  const sortBy = options.sortBy ?? "featured";

  const products = await queryPublishedProducts({
    collectionSlug,
    searchQuery,

    // Price sorting is performed after currency conversion.
    sortBy:
      sortBy === "price-asc" || sortBy === "price-desc"
        ? "featured"
        : sortBy,

    limit: 100,
  });

  if (
    sortBy !== "price-asc" &&
    sortBy !== "price-desc"
  ) {
    return products;
  }

  const currencyOptions: CurrencySortOptions = {
    exchangeRates: options.exchangeRates ?? [],
    displayCurrency: options.displayCurrency ?? "USD",
    fallbackCurrency: (
      options.fallbackCurrency ?? "USD"
    ).trim().toUpperCase(),
  };

  return sortProductsByDisplayPrice(
    products,
    sortBy,
    currencyOptions
  );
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
