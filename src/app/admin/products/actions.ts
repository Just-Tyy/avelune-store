
"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

type ActionResult = {
  success: boolean;
  message: string;
  sku?: string;
  slug?: string;
};

type ProductVariantInput = {
  id?: number | null;
  variant_sku?: string | null;
  size?: string | null;
  color?: string | null;
  price_override?: number | null;
  initial_stock?: number | string | null;
  is_active?: boolean;
  is_tracked?: boolean;
};

type ProductImageInput = {
  view_type: string;
  image_path: string;
  alt_text?: string;
  sort_order?: number;
};

const allowedStatuses = ["draft", "active", "archived"] as const;

async function authorizeProductManagement() {
  const admin = await requireAdmin();

  if (admin.role !== "owner" && admin.role !== "admin") {
    throw new Error("You do not have permission to manage products.");
  }

  return admin;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Generates the collection portion of an AVELUNE SKU.
 *
 * Finishing Touch      -> FT
 * Original Collection  -> OC
 * Essentials           -> ES
 */
function getCollectionCode(collectionName: string) {
  const words =
    collectionName
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .match(/[A-Za-z0-9]+/g) ?? [];

  if (words.length === 0) return "";

  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }

  return words.map((word) => word[0]).join("").toUpperCase();
}

function readText(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function readJson<T>(formData: FormData, key: string): T {
  const value = readText(formData, key);

  if (!value) {
    return [] as T;
  }

  try {
    return JSON.parse(value) as T;
  } catch {
    throw new Error(
      `The ${key} data is invalid. Please refresh and try again.`,
    );
  }
}

function validateVariants(variants: ProductVariantInput[]) {
  if (!Array.isArray(variants)) {
    throw new Error("The product variants data is invalid.");
  }

  const seen = new Set<string>();

  return variants.map((variant) => {
    const size = variant.size?.trim() || null;
    const color = variant.color?.trim() || null;

    if (!size && !color) {
      throw new Error("Every variant must have a size or colour.");
    }

    const combination = `${size ?? ""}|${color ?? ""}`.toLowerCase();

    if (seen.has(combination)) {
      throw new Error(
        "Duplicate size and colour combinations are not allowed.",
      );
    }

    seen.add(combination);

    const priceOverride =
      variant.price_override === null ||
      variant.price_override === undefined ||
      (variant.price_override as unknown) === ""
        ? null
        : Number(variant.price_override);

    if (
      priceOverride !== null &&
      (!Number.isFinite(priceOverride) || priceOverride < 0)
    ) {
      throw new Error(
        "Variant price overrides must be zero or greater.",
      );
    }

    // Existing variants are managed through Inventory Management.
    // Initial stock is only accepted for newly created variants.
    const initialStock =
      variant.id !== null && variant.id !== undefined
        ? 0
        : Number(variant.initial_stock ?? 0);

    if (!Number.isSafeInteger(initialStock) || initialStock < 0) {
      throw new Error(
        "Initial stock must be a non-negative whole number.",
      );
    }

    const isTracked = variant.is_tracked !== false;

    if (!isTracked && initialStock > 0) {
      throw new Error(
        "Initial stock cannot be assigned to an untracked variant.",
      );
    }

    const variantSku =
      variant.variant_sku?.trim() ||
      [
        "AV",
        slugify(size ?? "standard").toUpperCase(),
        slugify(color ?? "default").toUpperCase(),
      ].join("-");

    return {
      id: variant.id ?? null,
      variant_sku: variantSku,
      size,
      color,
      price_override: priceOverride,
      initial_stock: initialStock,
      is_active: variant.is_active !== false,
      is_tracked: isTracked,
    };
  });
}

function validateImages(
  images: ProductImageInput[],
  productName: string,
) {
  if (!Array.isArray(images)) {
    throw new Error("The product images data is invalid.");
  }

  const seen = new Set<string>();

  return images.map((image, index) => {
    const viewType = slugify(String(image.view_type ?? ""));

    if (!viewType) {
      throw new Error("Every product image needs a label.");
    }

    if (viewType.length > 80) {
      throw new Error(
        "Image labels must be 80 characters or fewer.",
      );
    }

    if (seen.has(viewType)) {
      throw new Error(
        "Each product image must have a unique label. Please rename duplicate labels.",
      );
    }

    seen.add(viewType);

    const imagePath = String(image.image_path ?? "").trim();

    let validCloudinaryUrl = false;

    try {
      const parsedUrl = new URL(imagePath);

      validCloudinaryUrl =
        parsedUrl.protocol === "https:" &&
        parsedUrl.hostname === "res.cloudinary.com";
    } catch {
      validCloudinaryUrl = false;
    }

    if (!validCloudinaryUrl) {
      throw new Error(
        "Product images must use a valid Cloudinary image URL.",
      );
    }

    const altText =
      String(image.alt_text ?? "").trim() ||
      `${productName} - ${viewType.replace(/-/g, " ")}`;

    if (altText.length > 255) {
      throw new Error(
        "Image labels must be 255 characters or fewer.",
      );
    }

    return {
      view_type: viewType,
      image_path: imagePath,
      alt_text: altText,
      sort_order:
        Number.isInteger(image.sort_order) && image.sort_order! >= 0
          ? image.sort_order!
          : index,
    };
  });
}

function readProductData(formData: FormData, requireSku = true) {
  const sku = readText(formData, "sku").toUpperCase();
  const name = readText(formData, "name");
  const description = readText(formData, "description");
  const materialDetails = readText(formData, "material_details");
  const collectionSlug = readText(formData, "collection_slug");
  const category = readText(formData, "category");

  const suppliedSlug = readText(formData, "slug");
  const slug = slugify(suppliedSlug || name);

  const basePrice = Number(readText(formData, "base_price"));
  const status = readText(formData, "status") || "draft";
  const sortOrder = Number(readText(formData, "sort_order") || "0");
  const featured = readText(formData, "featured") === "true";

  const skuIsValid = /^[A-Z0-9][A-Z0-9_-]{1,49}$/.test(sku);

  if (requireSku && !skuIsValid) {
    throw new Error(
      "Enter a valid product SKU (2–50 letters, numbers, _ or -).",
    );
  }

  if (!requireSku && sku && !skuIsValid) {
    throw new Error(
      "Enter a valid product SKU (2–50 letters, numbers, _ or -).",
    );
  }

  if (!name || !slug || !collectionSlug || !category) {
    throw new Error(
      "Product name, slug, collection and category are required.",
    );
  }

  if (!Number.isFinite(basePrice) || basePrice < 0) {
    throw new Error("Enter a valid product price in naira.");
  }

  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    throw new Error(
      "Sort order must be a non-negative whole number.",
    );
  }

  if (
    !allowedStatuses.includes(
      status as (typeof allowedStatuses)[number],
    )
  ) {
    throw new Error("Select a valid product status.");
  }

  const variants = validateVariants(
    readJson<ProductVariantInput[]>(formData, "variants"),
  );

  const images = validateImages(
    readJson<ProductImageInput[]>(formData, "images"),
    name,
  );

  return {
    sku,
    name,
    slug,
    description: description || null,
    materialDetails: materialDetails || null,
    collectionSlug,
    category,
    basePrice,
    status,
    sortOrder,
    featured,
    variants,
    images,
  };
}

function revalidateProductPages(slug: string) {
  revalidatePath("/admin");
  revalidatePath("/admin/products");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/deleted");
  revalidatePath("/");
  revalidatePath("/shop");
  revalidatePath(`/product/${slug}`);
}

export async function createProduct(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await authorizeProductManagement();

  try {
    // New product SKUs are generated exclusively on the server.
    // Any SKU supplied by the client is intentionally ignored.
    const product = readProductData(formData, false);

    // Only active, non-deleted collections can receive new products.
    const collectionRows = await sql`
      SELECT slug, name, is_active, deleted_at
      FROM public.collections
    `;

    const selectedCollection = collectionRows.find(
      (collection) =>
        String(collection.slug) === product.collectionSlug &&
        collection.is_active === true &&
        collection.deleted_at === null,
    );

    if (!selectedCollection) {
      throw new Error(
        "The selected collection could not be found or is no longer active. Refresh the page and select an active collection.",
      );
    }

    const collectionName = String(selectedCollection.name);
    const collectionCode = getCollectionCode(collectionName);

    if (!collectionCode) {
      throw new Error(
        "Unable to generate a SKU for this collection. Check the collection name.",
      );
    }

    // Prevent two collections from generating the same SKU prefix.
    const conflictingCollection = collectionRows.find((collection) => {
      if (String(collection.slug) === product.collectionSlug) {
        return false;
      }

      return (
        getCollectionCode(String(collection.name)) === collectionCode
      );
    });

    if (conflictingCollection) {
      throw new Error(
        `The collection code "${collectionCode}" is already used by another collection. Rename one of the collections before creating this product.`,
      );
    }

    const variantsJson = JSON.stringify(product.variants);
    const imagesJson = JSON.stringify(product.images);

    const insertedRows = await sql`
      WITH sku_lock AS MATERIALIZED (
        SELECT pg_advisory_xact_lock(741852963)
      ),

      collection_stats AS MATERIALIZED (
        SELECT
          COUNT(*)::bigint AS product_count,
          COALESCE(
            MAX(
              (
                REGEXP_MATCH(
                  existing.sku,
                  ${`^AV-${collectionCode}-([0-9]+)$`}
                )
              )[1]::bigint
            ),
            0
          ) AS highest_existing_number
        FROM public.products existing
        CROSS JOIN sku_lock
        WHERE existing.collection_slug = ${product.collectionSlug}
      ),

      next_sequence AS (
        INSERT INTO public.collection_sku_counters (
          collection_slug,
          last_number,
          updated_at
        )
        SELECT
          ${product.collectionSlug},
          GREATEST(
            collection_stats.product_count,
            collection_stats.highest_existing_number
          ) + 1,
          NOW()
        FROM collection_stats

        ON CONFLICT (collection_slug)
        DO UPDATE SET
          last_number = GREATEST(
            public.collection_sku_counters.last_number,
            EXCLUDED.last_number - 1
          ) + 1,
          updated_at = NOW()

        RETURNING last_number
      ),

      candidate_sku AS MATERIALIZED (
        SELECT
          'AV-' ||
          ${collectionCode} ||
          '-' ||
          LPAD(next_sequence.last_number::text, 3, '0') AS sku
        FROM next_sequence
      ),

      inserted_product AS (
        INSERT INTO public.products (
          sku,
          slug,
          name,
          collection_slug,
          category,
          description,
          material_details,
          base_price,
          currency,
          status,
          featured,
          sort_order,
          created_at,
          updated_at
        )
        SELECT
          candidate_sku.sku,
          ${product.slug},
          ${product.name},
          ${product.collectionSlug},
          ${product.category},
          ${product.description},
          ${product.materialDetails},
          ${product.basePrice},
          'NGN',
          ${product.status},
          ${product.featured},
          ${product.sortOrder},
          NOW(),
          NOW()
        FROM candidate_sku
        RETURNING sku
      ),

      inserted_variants AS (
        INSERT INTO public.product_variants (
          product_sku,
          variant_sku,
          size,
          color,
          price_override,
          is_active,
          is_tracked,
          created_at,
          updated_at
        )
        SELECT
          p.sku,
          p.sku || '-' ||
            REGEXP_REPLACE(
              UPPER(COALESCE(NULLIF(v.size, ''), 'STANDARD')),
              '[^A-Z0-9_-]+',
              '-',
              'g'
            ) || '-' ||
            REGEXP_REPLACE(
              UPPER(COALESCE(NULLIF(v.color, ''), 'DEFAULT')),
              '[^A-Z0-9_-]+',
              '-',
              'g'
            ),
          v.size,
          v.color,
          v.price_override,
          v.is_active,
          v.is_tracked,
          NOW(),
          NOW()
        FROM inserted_product p
        CROSS JOIN JSONB_TO_RECORDSET(
          ${variantsJson}::jsonb
        ) AS v(
          size text,
          color text,
          price_override numeric,
          initial_stock integer,
          is_active boolean,
          is_tracked boolean
        )
        RETURNING id, size, color
      ),

      inserted_inventory AS (
        INSERT INTO public.inventory (
          variant_id,
          quantity_on_hand,
          quantity_reserved,
          reorder_threshold
        )
        SELECT
          iv.id,
          v.initial_stock,
          0,
          0
        FROM inserted_variants iv
        INNER JOIN JSONB_TO_RECORDSET(
          ${variantsJson}::jsonb
        ) AS v(
          size text,
          color text,
          initial_stock integer
        )
          ON iv.size IS NOT DISTINCT FROM v.size
         AND iv.color IS NOT DISTINCT FROM v.color
        RETURNING
          variant_id,
          quantity_on_hand,
          quantity_reserved
      ),

      logged_initial_stock AS (
        INSERT INTO public.inventory_movements (
          variant_id,
          movement_type,
          quantity_on_hand_delta,
          quantity_reserved_delta,
          quantity_on_hand_before,
          quantity_on_hand_after,
          quantity_reserved_before,
          quantity_reserved_after,
          reference,
          notes,
          actor_user_id
        )
        SELECT
          variant_id,
          'restock',
          quantity_on_hand,
          0,
          0,
          quantity_on_hand,
          0,
          0,
          'Initial stock',
          'Initial stock entered during product creation.',
          ${admin.clerkUserId}
        FROM inserted_inventory
        WHERE quantity_on_hand > 0
        RETURNING id
      ),

      inserted_images AS (
        INSERT INTO public.product_images (
          product_sku,
          view_type,
          image_path,
          alt_text,
          sort_order
        )
        SELECT
          p.sku,
          i.view_type,
          i.image_path,
          i.alt_text,
          i.sort_order
        FROM inserted_product p
        CROSS JOIN JSONB_TO_RECORDSET(
          ${imagesJson}::jsonb
        ) AS i(
          view_type text,
          image_path text,
          alt_text text,
          sort_order integer
        )
        RETURNING id
      )

      SELECT sku
      FROM inserted_product
    `;

    if (!insertedRows.length) {
      throw new Error(
        "Unable to generate an available product SKU. Please try again.",
      );
    }

    const finalSku = String(insertedRows[0].sku);

    revalidateProductPages(product.slug);

    return {
      success: true,
      message: "Product created successfully.",
      sku: finalSku,
      slug: product.slug,
    };
  } catch (error) {
    console.error("Create product error:", error);

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Unable to create product. Check the product details and try again.",
    };
  }
}

export async function updateProduct(
  formData: FormData,
): Promise<ActionResult> {
  const admin = await authorizeProductManagement();

  try {
    const product = readProductData(formData);

    // Prevent assigning an existing product to a deleted or inactive collection.
    const activeCollection = await sql`
      SELECT slug
      FROM public.collections
      WHERE slug = ${product.collectionSlug}
        AND is_active = true
        AND deleted_at IS NULL
      LIMIT 1
    `;

    if (activeCollection.length === 0) {
      throw new Error(
        "The selected collection is unavailable. Refresh the page and choose an active collection.",
      );
    }

    const variantsJson = JSON.stringify(product.variants);
    const imagesJson = JSON.stringify(product.images);

    const updatedRows = await sql`
      WITH updated_product AS (
        UPDATE public.products
        SET
          slug = ${product.slug},
          name = ${product.name},
          collection_slug = ${product.collectionSlug},
          category = ${product.category},
          description = ${product.description},
          material_details = ${product.materialDetails},
          base_price = ${product.basePrice},
          currency = 'NGN',
          status = ${product.status},
          featured = ${product.featured},
          sort_order = ${product.sortOrder},
          updated_at = NOW()
        WHERE sku = ${product.sku}
          AND deleted_at IS NULL
        RETURNING sku
      ),

      updated_variants AS (
        UPDATE public.product_variants pv
        SET
          variant_sku = COALESCE(
            NULLIF(v.variant_sku, ''),
            pv.variant_sku
          ),
          size = v.size,
          color = v.color,
          price_override = v.price_override,
          is_active = v.is_active,
          is_tracked = v.is_tracked,
          updated_at = NOW()
        FROM updated_product p
        CROSS JOIN JSONB_TO_RECORDSET(
          ${variantsJson}::jsonb
        ) AS v(
          id bigint,
          variant_sku text,
          size text,
          color text,
          price_override numeric,
          initial_stock integer,
          is_active boolean,
          is_tracked boolean
        )
        WHERE pv.id = v.id
          AND pv.product_sku = p.sku
          AND v.id IS NOT NULL
        RETURNING pv.id
      ),

      inserted_variants AS (
        INSERT INTO public.product_variants (
          product_sku,
          variant_sku,
          size,
          color,
          price_override,
          is_active,
          is_tracked,
          created_at,
          updated_at
        )
        SELECT
          p.sku,
          v.variant_sku,
          v.size,
          v.color,
          v.price_override,
          v.is_active,
          v.is_tracked,
          NOW(),
          NOW()
        FROM updated_product p
        CROSS JOIN JSONB_TO_RECORDSET(
          ${variantsJson}::jsonb
        ) AS v(
          id bigint,
          variant_sku text,
          size text,
          color text,
          price_override numeric,
          initial_stock integer,
          is_active boolean,
          is_tracked boolean
        )
        WHERE v.id IS NULL
        RETURNING id, size, color
      ),

      deactivated_variants AS (
        UPDATE public.product_variants pv
        SET
          is_active = false,
          updated_at = NOW()
        FROM updated_product p
        WHERE pv.product_sku = p.sku
          AND NOT EXISTS (
            SELECT 1
            FROM JSONB_TO_RECORDSET(
              ${variantsJson}::jsonb
            ) AS v(id bigint)
            WHERE v.id = pv.id
          )
        RETURNING pv.id
      ),

      ensured_inventory AS (
        INSERT INTO public.inventory (variant_id)
        SELECT id FROM updated_variants
        ON CONFLICT (variant_id) DO NOTHING
        RETURNING variant_id
      ),

      inserted_inventory AS (
        INSERT INTO public.inventory (
          variant_id,
          quantity_on_hand,
          quantity_reserved,
          reorder_threshold
        )
        SELECT
          iv.id,
          v.initial_stock,
          0,
          0
        FROM inserted_variants iv
        INNER JOIN JSONB_TO_RECORDSET(
          ${variantsJson}::jsonb
        ) AS v(
          id bigint,
          size text,
          color text,
          initial_stock integer
        )
          ON iv.size IS NOT DISTINCT FROM v.size
         AND iv.color IS NOT DISTINCT FROM v.color
        WHERE v.id IS NULL
        ON CONFLICT (variant_id) DO NOTHING
        RETURNING
          variant_id,
          quantity_on_hand,
          quantity_reserved
      ),

      logged_initial_stock AS (
        INSERT INTO public.inventory_movements (
          variant_id,
          movement_type,
          quantity_on_hand_delta,
          quantity_reserved_delta,
          quantity_on_hand_before,
          quantity_on_hand_after,
          quantity_reserved_before,
          quantity_reserved_after,
          reference,
          notes,
          actor_user_id
        )
        SELECT
          variant_id,
          'restock',
          quantity_on_hand,
          0,
          0,
          quantity_on_hand,
          0,
          0,
          'Initial stock',
          'Initial stock entered when adding a new product variant.',
          ${admin.clerkUserId}
        FROM inserted_inventory
        WHERE quantity_on_hand > 0
        RETURNING id
      ),

      image_payload AS (
        SELECT
          i.view_type,
          i.image_path,
          i.alt_text,
          i.sort_order
        FROM JSONB_TO_RECORDSET(
          ${imagesJson}::jsonb
        ) AS i(
          view_type text,
          image_path text,
          alt_text text,
          sort_order integer
        )
      ),

      updated_images AS (
        UPDATE public.product_images pi
        SET
          image_path = i.image_path,
          alt_text = i.alt_text,
          sort_order = i.sort_order
        FROM updated_product p
        CROSS JOIN image_payload i
        WHERE pi.product_sku = p.sku
          AND pi.view_type = i.view_type
        RETURNING pi.id
      ),

      inserted_images AS (
        INSERT INTO public.product_images (
          product_sku,
          view_type,
          image_path,
          alt_text,
          sort_order
        )
        SELECT
          p.sku,
          i.view_type,
          i.image_path,
          i.alt_text,
          i.sort_order
        FROM updated_product p
        CROSS JOIN image_payload i
        WHERE NOT EXISTS (
          SELECT 1
          FROM public.product_images existing
          WHERE existing.product_sku = p.sku
            AND existing.view_type = i.view_type
        )
        RETURNING id
      ),

      deleted_images AS (
        DELETE FROM public.product_images pi
        USING updated_product p
        WHERE pi.product_sku = p.sku
          AND NOT EXISTS (
            SELECT 1
            FROM image_payload i
            WHERE i.view_type = pi.view_type
          )
        RETURNING pi.id
      )

      SELECT sku
      FROM updated_product
    `;

    if (!updatedRows.length) {
      throw new Error(
        "Product not found, or it has already been moved to Deleted Items. Refresh the catalogue and try again.",
      );
    }

    revalidateProductPages(product.slug);

    return {
      success: true,
      message: "Product updated successfully.",
      sku: product.sku,
      slug: product.slug,
    };
  } catch (error) {
    console.error("Update product error:", error);

    return {
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "Unable to update product. Check the product details and try again.",
    };
  }
}

export async function deleteProduct(
  sku: string,
): Promise<ActionResult> {
  await authorizeProductManagement();

  const safeSku = String(sku || "").trim().toUpperCase();

  if (!/^[A-Z0-9][A-Z0-9_-]{1,49}$/.test(safeSku)) {
    return {
      success: false,
      message: "A valid product SKU is required.",
    };
  }

  try {
    const result = await sql`
      UPDATE public.products
      SET
        deleted_previous_status = status,
        deleted_previous_featured = featured,
        deleted_source = 'individual',
        deleted_collection_slug = NULL,
        status = 'archived',
        featured = false,
        deleted_at = NOW(),
        updated_at = NOW()
      WHERE sku = ${safeSku}
        AND deleted_at IS NULL
      RETURNING sku, slug
    `;

    if (!Array.isArray(result) || result.length === 0) {
      return {
        success: false,
        message:
          "This product could not be found, or it has already been deleted.",
      };
    }

    const slug = String(result[0].slug);

    revalidateProductPages(slug);

    return {
      success: true,
      message: "Product deleted successfully.",
      sku: safeSku,
      slug,
    };
  } catch (error) {
    console.error("Delete product error:", error);

    return {
      success: false,
      message:
        "Something went wrong while deleting this product. Please try again.",
    };
  }
}
