
import { sql } from "@/lib/db";

export type ProductReview = {
  id: string;
  customerName: string;
  rating: number;
  title: string | null;
  review: string;
  isVerifiedPurchase: boolean;
  createdAt: string;
};

type ReviewRow = {
  id: string;
  customer_name: string;
  rating: number;
  title: string | null;
  review: string;
  is_verified_purchase: boolean;
  created_at: string | Date;
};

function mapReview(row: ReviewRow): ProductReview {
  return {
    id: String(row.id),
    customerName: row.customer_name,
    rating: Number(row.rating),
    title: row.title,
    review: row.review,
    isVerifiedPurchase: row.is_verified_purchase,
    createdAt: new Date(row.created_at).toISOString(),
  };
}

export async function getApprovedProductReviews(
  productSku: string
): Promise<ProductReview[]> {
  const rows = (await sql`
    SELECT
      id::text AS id,
      customer_name,
      rating,
      title,
      review,
      is_verified_purchase,
      created_at
    FROM public.product_reviews
    WHERE product_sku = ${productSku}
      AND status = 'approved'
    ORDER BY created_at DESC
    LIMIT 30
  `) as ReviewRow[];

  return rows.map(mapReview);
}

export async function getFeaturedApprovedReviews(
  limit = 6
): Promise<(ProductReview & {
  productName: string;
  productSlug: string;
})[]> {
  const safeLimit = Math.min(Math.max(Math.floor(limit), 1), 12);

  const rows = (await sql`
    SELECT
      r.id::text AS id,
      r.customer_name,
      r.rating,
      r.title,
      r.review,
      r.is_verified_purchase,
      r.created_at,
      p.name AS product_name,
      p.slug AS product_slug
    FROM public.product_reviews AS r
    INNER JOIN public.products AS p
      ON p.sku = r.product_sku
    WHERE r.status = 'approved'
    ORDER BY
      r.is_verified_purchase DESC,
      r.created_at DESC
    LIMIT ${safeLimit}
  `) as (ReviewRow & {
    product_name: string;
    product_slug: string;
  })[];

  return rows.map((row) => ({
    ...mapReview(row),
    productName: row.product_name,
    productSlug: row.product_slug,
  }));
}
