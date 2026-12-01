
"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

type ActionResult =
  | { success: true; message: string }
  | { success: false; error: string };

function slugify(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function readName(formData: FormData) {
  return String(formData.get("name") || "").trim();
}

function readDescription(formData: FormData) {
  const value = String(formData.get("description") || "").trim();
  return value || null;
}

function readImageUrl(formData: FormData): string | null {
  const value = String(formData.get("image_url") || "").trim();
  return value || null;
}

function isValidImageUrl(value: string | null): boolean {
  if (!value) return true;
  if (value.length > 2000) return false;

  if (value.startsWith("/") && !value.startsWith("//")) {
    return true;
  }

  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function readSortOrder(formData: FormData): number | null {
  const raw = String(formData.get("sort_order") || "").trim();

  if (!raw) return null;

  const value = Number(raw);

  if (!Number.isSafeInteger(value) || value < 0) {
    return NaN;
  }

  return value;
}

function readActive(formData: FormData) {
  return formData.get("is_active") === "on";
}

function revalidateCollectionPages() {
  revalidatePath("/admin/collections");
  revalidatePath("/admin/products");
  revalidatePath("/admin/deleted");
  revalidatePath("/admin");
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath("/product/[slug]", "page");
}

function getDatabaseError(error: unknown): string {
  const message =
    error instanceof Error ? error.message.toLowerCase() : "";

  if (
    message.includes("collections_sort_order_key") ||
    message.includes("duplicate key")
  ) {
    return "That display order is already being used. Choose another number.";
  }

  if (
    message.includes("collections_pkey") ||
    message.includes("duplicate")
  ) {
    return "A collection with a similar name already exists. Try a different name.";
  }

  if (message.includes("foreign key")) {
    return "This collection is linked to existing records and cannot be changed in that way.";
  }

  return "Something went wrong while saving the collection. Please try again.";
}

export async function createCollection(
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const name = readName(formData);
  const description = readDescription(formData);
  const imageUrl = readImageUrl(formData);
  const requestedSortOrder = readSortOrder(formData);
  const isActive = readActive(formData);

  if (!name) {
    return { success: false, error: "Enter a collection name." };
  }

  if (name.length > 100) {
    return {
      success: false,
      error: "Collection names cannot exceed 100 characters.",
    };
  }

  if (Number.isNaN(requestedSortOrder)) {
    return {
      success: false,
      error: "Display order must be a whole number of zero or higher.",
    };
  }

  if (description && description.length > 1000) {
    return {
      success: false,
      error: "Descriptions cannot exceed 1,000 characters.",
    };
  }

  if (!isValidImageUrl(imageUrl)) {
    return {
      success: false,
      error: "Enter a valid HTTP, HTTPS or local public image URL.",
    };
  }

  const slug = slugify(name);

  if (!slug) {
    return {
      success: false,
      error: "This name cannot produce a valid collection URL.",
    };
  }

  try {
    const existing = await sql`
      SELECT slug
      FROM public.collections
      WHERE slug = ${slug}
      LIMIT 1
    `;

    if (Array.isArray(existing) && existing.length > 0) {
      return {
        success: false,
        error: "A collection with this name already exists.",
      };
    }

    let sortOrder = requestedSortOrder;

    if (sortOrder === null) {
      const result = await sql`
        SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order
        FROM public.collections
      `;

      sortOrder = Number(result[0]?.next_order ?? 0);
    }

    await sql`
      INSERT INTO public.collections (
        slug,
        name,
        description,
        image_url,
        sort_order,
        is_active
      )
      VALUES (
        ${slug},
        ${name},
        ${description},
        ${imageUrl},
        ${sortOrder},
        ${isActive}
      )
    `;

    revalidateCollectionPages();

    return {
      success: true,
      message: "Collection created successfully.",
    };
  } catch (error) {
    return {
      success: false,
      error: getDatabaseError(error),
    };
  }
}

export async function updateCollection(
  formData: FormData,
): Promise<ActionResult> {
  await requireAdmin();

  const slug = String(formData.get("slug") || "").trim();
  const name = readName(formData);
  const description = readDescription(formData);
  const imageUrl = readImageUrl(formData);
  const sortOrder = readSortOrder(formData);
  const isActive = readActive(formData);

  if (!slug) {
    return {
      success: false,
      error: "The collection identifier is missing.",
    };
  }

  if (!name) {
    return { success: false, error: "Enter a collection name." };
  }

  if (name.length > 100) {
    return {
      success: false,
      error: "Collection names cannot exceed 100 characters.",
    };
  }

  if (sortOrder === null || Number.isNaN(sortOrder)) {
    return {
      success: false,
      error: "Enter a valid whole-number display order.",
    };
  }

  if (description && description.length > 1000) {
    return {
      success: false,
      error: "Descriptions cannot exceed 1,000 characters.",
    };
  }

  if (!isValidImageUrl(imageUrl)) {
    return {
      success: false,
      error: "Enter a valid HTTP, HTTPS or local public image URL.",
    };
  }

  try {
    const result = await sql`
      UPDATE public.collections
      SET
        name = ${name},
        description = ${description},
        image_url = ${imageUrl},
        sort_order = ${sortOrder},
        is_active = ${isActive},
        updated_at = NOW()
      WHERE slug = ${slug}
        AND deleted_at IS NULL
      RETURNING slug
    `;

    if (!Array.isArray(result) || result.length === 0) {
      return {
        success: false,
        error: "This collection could not be found. Refresh and try again.",
      };
    }

    revalidateCollectionPages();

    return {
      success: true,
      message: "Collection updated successfully.",
    };
  } catch (error) {
    return {
      success: false,
      error: getDatabaseError(error),
    };
  }
}

export async function setCollectionStatus(
  slug: string,
  isActive: boolean,
): Promise<ActionResult> {
  await requireAdmin();

  const safeSlug = String(slug || "").trim();

  if (!safeSlug) {
    return {
      success: false,
      error: "The collection identifier is missing.",
    };
  }

  if (typeof isActive !== "boolean") {
    return {
      success: false,
      error: "Invalid collection status.",
    };
  }

  try {
    const result = await sql`
      UPDATE public.collections
      SET
        is_active = ${isActive},
        updated_at = NOW()
      WHERE slug = ${safeSlug}
        AND deleted_at IS NULL
      RETURNING slug
    `;

    if (!Array.isArray(result) || result.length === 0) {
      return {
        success: false,
        error: "This collection could not be found. Refresh and try again.",
      };
    }

    revalidateCollectionPages();

    return {
      success: true,
      message: isActive
        ? "Collection activated successfully."
        : "Collection deactivated successfully.",
    };
  } catch (error) {
    return {
      success: false,
      error: getDatabaseError(error),
    };
  }
}

export async function deleteCollection(
  slug: string,
): Promise<ActionResult> {
  await requireAdmin();

  const safeSlug = String(slug || "").trim();

  if (!safeSlug) {
    return {
      success: false,
      error: "The collection identifier is missing.",
    };
  }

  try {
    const result = await sql`
      WITH target_collection AS MATERIALIZED (
        SELECT
          slug,
          is_active
        FROM public.collections
        WHERE slug = ${safeSlug}
          AND deleted_at IS NULL
        LIMIT 1
      ),

      deleted_products AS (
        UPDATE public.products AS p
        SET
          deleted_previous_status = p.status,
          deleted_previous_featured = p.featured,
          deleted_source = 'collection',
          deleted_collection_slug = target.slug,
          status = 'archived',
          featured = false,
          deleted_at = NOW(),
          updated_at = NOW()
        FROM target_collection AS target
        WHERE p.collection_slug = target.slug
          AND p.deleted_at IS NULL
        RETURNING p.sku
      ),

      deleted_collection AS (
        UPDATE public.collections AS c
        SET
          deleted_previous_is_active = target.is_active,
          is_active = false,
          deleted_at = NOW(),
          updated_at = NOW()
        FROM target_collection AS target
        WHERE c.slug = target.slug
          AND c.deleted_at IS NULL
        RETURNING c.slug
      )

      SELECT
        deleted_collection.slug,
        (SELECT COUNT(*) FROM deleted_products)::int
          AS deleted_product_count
      FROM deleted_collection
    `;

    if (!Array.isArray(result) || result.length === 0) {
      return {
        success: false,
        error:
          "This collection could not be found, or it has already been deleted.",
      };
    }

    const deletedProductCount = Number(
      result[0].deleted_product_count || 0,
    );

    revalidateCollectionPages();

    return {
      success: true,
      message: `Collection deleted successfully. ${deletedProductCount} ${
        deletedProductCount === 1 ? "product was" : "products were"
      } also removed from the active catalogue.`,
    };
  } catch (error) {
    console.error("Delete collection error:", error);

    return {
      success: false,
      error:
        "Something went wrong while deleting this collection. Please try again.",
    };
  }
}