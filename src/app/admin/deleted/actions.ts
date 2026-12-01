
"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

type ActionResult = {
  success: boolean;
  message: string;
};

async function authorizeDeletedItemsManagement() {
  const admin = await requireAdmin();

  if (!["owner", "admin"].includes(String(admin.role).toLowerCase())) {
    throw new Error("You are not authorised to manage deleted items.");
  }
}

function revalidateDeletedPages(slug?: string) {
  revalidatePath("/admin/deleted");
  revalidatePath("/admin/products");
  revalidatePath("/admin/collections");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/shop");

  if (slug) {
    revalidatePath(`/product/${slug}`);
  }
}

function readSku(value: string) {
  const sku = String(value || "").trim().toUpperCase();

  return /^[A-Z0-9][A-Z0-9_-]{1,49}$/.test(sku)
    ? sku
    : null;
}

function readSlug(value: string) {
  const slug = String(value || "").trim();

  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
    ? slug
    : null;
}

/* -----------------------------------------
   RESTORE PRODUCT
----------------------------------------- */

export async function restoreProduct(
  sku: string,
): Promise<ActionResult> {
  await authorizeDeletedItemsManagement();

  const safeSku = readSku(sku);

  if (!safeSku) {
    return {
      success: false,
      message: "A valid product SKU is required.",
    };
  }

  try {
    const result = await sql`
      UPDATE public.products
      SET
        status = COALESCE(deleted_previous_status, 'active'),
        featured = COALESCE(deleted_previous_featured, false),
        deleted_at = NULL,
        deleted_source = NULL,
        deleted_collection_slug = NULL,
        deleted_previous_status = NULL,
        deleted_previous_featured = NULL,
        updated_at = NOW()
      WHERE sku = ${safeSku}
        AND deleted_at IS NOT NULL
        AND deleted_source IS DISTINCT FROM 'collection'
      RETURNING slug
    `;

    if (!Array.isArray(result) || result.length === 0) {
      return {
        success: false,
        message:
          "This product cannot be restored individually. It may belong to a deleted collection.",
      };
    }

    revalidateDeletedPages(String(result[0].slug));

    return {
      success: true,
      message: "Product restored successfully.",
    };
  } catch (error) {
    console.error("Restore product error:", error);

    return {
      success: false,
      message: "Unable to restore this product. Please try again.",
    };
  }
}

/* -----------------------------------------
   RESTORE COLLECTION
----------------------------------------- */

export async function restoreCollection(
  slug: string,
): Promise<ActionResult> {
  await authorizeDeletedItemsManagement();

  const safeSlug = readSlug(slug);

  if (!safeSlug) {
    return {
      success: false,
      message: "A valid collection identifier is required.",
    };
  }

  try {
    const result = await sql`
      WITH restored_collection AS (
        UPDATE public.collections
        SET
          is_active = COALESCE(deleted_previous_is_active, false),
          deleted_at = NULL,
          deleted_previous_is_active = NULL,
          updated_at = NOW()
        WHERE slug = ${safeSlug}
          AND deleted_at IS NOT NULL
        RETURNING slug
      ),

      restored_products AS (
        UPDATE public.products AS p
        SET
          status = COALESCE(p.deleted_previous_status, 'active'),
          featured = COALESCE(p.deleted_previous_featured, false),
          deleted_at = NULL,
          deleted_source = NULL,
          deleted_collection_slug = NULL,
          deleted_previous_status = NULL,
          deleted_previous_featured = NULL,
          updated_at = NOW()
        FROM restored_collection AS c
        WHERE p.deleted_at IS NOT NULL
          AND p.deleted_source = 'collection'
          AND p.deleted_collection_slug = c.slug
        RETURNING p.sku
      )

      SELECT
        c.slug,
        (SELECT COUNT(*) FROM restored_products)::int
          AS restored_product_count
      FROM restored_collection AS c
    `;

    if (!Array.isArray(result) || result.length === 0) {
      return {
        success: false,
        message:
          "This collection could not be found, or it has already been restored.",
      };
    }

    const restoredCount = Number(
      result[0].restored_product_count || 0,
    );

    revalidateDeletedPages();

    return {
      success: true,
      message: `Collection restored successfully. ${restoredCount} ${
        restoredCount === 1 ? "associated product was" : "associated products were"
      } also restored.`,
    };
  } catch (error) {
    console.error("Restore collection error:", error);

    return {
      success: false,
      message: "Unable to restore this collection. Please try again.",
    };
  }
}

/* -----------------------------------------
   PERMANENTLY DELETE PRODUCT
----------------------------------------- */

export async function permanentlyDeleteProduct(
  sku: string,
): Promise<ActionResult> {
  await authorizeDeletedItemsManagement();

  const safeSku = readSku(sku);

  if (!safeSku) {
    return {
      success: false,
      message: "A valid product SKU is required.",
    };
  }

  try {
    const result = await sql`
      WITH target_product AS MATERIALIZED (
        SELECT sku, slug
        FROM public.products
        WHERE sku = ${safeSku}
          AND deleted_at IS NOT NULL
        LIMIT 1
      ),

      deletion_blockers AS MATERIALIZED (
        SELECT
          EXISTS (
            SELECT 1
            FROM public.order_items AS oi
            JOIN target_product AS target
              ON oi.product_sku = target.sku
          ) AS has_order_history,

          EXISTS (
            SELECT 1
            FROM public.product_variants AS pv
            JOIN public.inventory_movements AS im
              ON im.variant_id = pv.id
            JOIN target_product AS target
              ON pv.product_sku = target.sku
          ) AS has_inventory_history
      ),

      permanently_deleted AS (
        DELETE FROM public.products AS p
        USING target_product AS target,
              deletion_blockers AS blockers
        WHERE p.sku = target.sku
          AND blockers.has_order_history = false
          AND blockers.has_inventory_history = false
        RETURNING p.sku
      )

      SELECT
        target_product.slug,
        deletion_blockers.has_order_history,
        deletion_blockers.has_inventory_history,
        (SELECT COUNT(*) FROM permanently_deleted)::int
          AS deleted_count
      FROM target_product
      CROSS JOIN deletion_blockers
    `;

    if (!Array.isArray(result) || result.length === 0) {
      return {
        success: false,
        message:
          "This product was not found in Deleted Items.",
      };
    }

    const row = result[0];

    if (row.has_order_history) {
      return {
        success: false,
        message:
          "This product cannot be permanently deleted because it is linked to historical customer orders.",
      };
    }

    if (row.has_inventory_history) {
      return {
        success: false,
        message:
          "This product cannot be permanently deleted because it has historical inventory movements.",
      };
    }

    if (Number(row.deleted_count) === 0) {
      return {
        success: false,
        message:
          "The product could not be permanently deleted. Its database relationships may prevent deletion.",
      };
    }

    revalidateDeletedPages(String(row.slug));

    return {
      success: true,
      message:
        "Product permanently deleted. Its related database records were removed where permitted.",
    };
  } catch (error) {
    console.error("Permanent product deletion error:", error);

    return {
      success: false,
      message:
        "The database prevented this deletion because the product is still linked to protected records.",
    };
  }
}

/* -----------------------------------------
   PERMANENTLY DELETE COLLECTION
----------------------------------------- */

export async function permanentlyDeleteCollection(
  slug: string,
): Promise<ActionResult> {
  await authorizeDeletedItemsManagement();

  const safeSlug = readSlug(slug);

  if (!safeSlug) {
    return {
      success: false,
      message: "A valid collection identifier is required.",
    };
  }

  try {
    const result = await sql`
      WITH target_collection AS MATERIALIZED (
        SELECT slug
        FROM public.collections
        WHERE slug = ${safeSlug}
          AND deleted_at IS NOT NULL
        LIMIT 1
      ),

      linked_products AS MATERIALIZED (
        SELECT COUNT(*)::int AS product_count
        FROM public.products AS p
        JOIN target_collection AS target
          ON p.collection_slug = target.slug
      ),

      permanently_deleted AS (
        DELETE FROM public.collections AS c
        USING target_collection AS target,
              linked_products AS linked
        WHERE c.slug = target.slug
          AND linked.product_count = 0
        RETURNING c.slug
      )

      SELECT
        (SELECT COUNT(*) FROM target_collection)::int
          AS collection_found,
        linked_products.product_count,
        (SELECT COUNT(*) FROM permanently_deleted)::int
          AS deleted_count
      FROM linked_products
    `;

    if (!Array.isArray(result) || result.length === 0) {
      return {
        success: false,
        message: "Unable to process this collection.",
      };
    }

    const row = result[0];

    if (Number(row.collection_found) === 0) {
      return {
        success: false,
        message:
          "This collection was not found in Deleted Items.",
      };
    }

    if (Number(row.product_count) > 0) {
      return {
        success: false,
        message:
          `This collection still has ${Number(row.product_count)} linked product(s). Permanently delete or otherwise resolve those products first. No products were deleted.`,
      };
    }

    if (Number(row.deleted_count) === 0) {
      return {
        success: false,
        message:
          "The collection could not be permanently deleted because of existing database relationships.",
      };
    }

    revalidateDeletedPages();

    return {
      success: true,
      message: "Collection permanently deleted.",
    };
  } catch (error) {
    console.error("Permanent collection deletion error:", error);

    return {
      success: false,
      message:
        "The database prevented this collection from being permanently deleted.",
    };
  }
}
