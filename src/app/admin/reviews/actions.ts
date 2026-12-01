
"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

type ActionResult =
  | { success: true; message: string }
  | { success: false; error: string };

function revalidateReviewPages(productSlug?: string) {
  revalidatePath("/admin/reviews");
  revalidatePath("/");
  revalidatePath("/shop");

  if (productSlug) {
    revalidatePath(`/products/${productSlug}`);
  }
}

export async function moderateReview(
  reviewId: number,
  status: "approved" | "rejected"
): Promise<ActionResult> {
  await requireAdmin();

  if (
    !Number.isSafeInteger(reviewId) ||
    reviewId < 1 ||
    !["approved", "rejected"].includes(status)
  ) {
    return {
      success: false,
      error: "Invalid review or moderation status.",
    };
  }

  try {
    const result = await sql`
      UPDATE public.product_reviews AS r
      SET
        status = ${status},
        updated_at = NOW()
      FROM public.products AS p
      WHERE r.id = ${reviewId}
        AND p.sku = r.product_sku
      RETURNING p.slug
    `;

    if (!result.length) {
      return {
        success: false,
        error: "Review not found. Refresh and try again.",
      };
    }

    revalidateReviewPages(String(result[0].slug));

    return {
      success: true,
      message:
        status === "approved"
          ? "Review approved successfully."
          : "Review rejected successfully.",
    };
  } catch {
    return {
      success: false,
      error: "Unable to update this review. Please try again.",
    };
  }
}

export async function deleteReview(
  reviewId: number
): Promise<ActionResult> {
  await requireAdmin();

  if (!Number.isSafeInteger(reviewId) || reviewId < 1) {
    return {
      success: false,
      error: "Invalid review identifier.",
    };
  }

  try {
    const result = await sql`
      DELETE FROM public.product_reviews AS r
      USING public.products AS p
      WHERE r.id = ${reviewId}
        AND p.sku = r.product_sku
      RETURNING p.slug
    `;

    if (!result.length) {
      return {
        success: false,
        error: "Review not found. Refresh and try again.",
      };
    }

    revalidateReviewPages(String(result[0].slug));

    return {
      success: true,
      message: "Review deleted successfully.",
    };
  } catch {
    return {
      success: false,
      error: "Unable to delete this review. Please try again.",
    };
  }
}
