
"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

type MovementType = "restock" | "adjustment" | "damage" | "return";

type ActionResult = {
  success: boolean;
  message: string;
};

export async function adjustInventory(
  formData: FormData
): Promise<ActionResult> {
  const admin = await requireAdmin();

  const variantId = Number(formData.get("variantId"));
  const movementType = String(formData.get("movementType") || "");
  const quantity = Number(formData.get("quantity"));
  const direction = String(formData.get("direction") || "increase");
  const reference = String(formData.get("reference") || "").trim();
  const notes = String(formData.get("notes") || "").trim();

  const allowedTypes: MovementType[] = [
    "restock",
    "adjustment",
    "damage",
    "return",
  ];

  if (!Number.isSafeInteger(variantId) || variantId <= 0) {
    return { success: false, message: "Select a valid product variant." };
  }

  if (!allowedTypes.includes(movementType as MovementType)) {
    return { success: false, message: "Select a valid stock movement." };
  }

  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    return {
      success: false,
      message: "Enter a valid quantity greater than zero.",
    };
  }

  if (direction !== "increase" && direction !== "decrease") {
    return {
      success: false,
      message: "Invalid stock adjustment direction.",
    };
  }

  if (reference.length > 120 || notes.length > 500) {
    return {
      success: false,
      message: "Reference or notes are too long.",
    };
  }

  if (
    (movementType === "restock" || movementType === "return") &&
    direction !== "increase"
  ) {
    return {
      success: false,
      message: "Restock and return movements must increase stock.",
    };
  }

  if (movementType === "damage" && direction !== "decrease") {
    return {
      success: false,
      message: "Damage movements must decrease stock.",
    };
  }

  const delta = direction === "decrease" ? -quantity : quantity;

  try {
    const result = await sql`
      WITH changed_inventory AS (
        INSERT INTO public.inventory (
          variant_id,
          quantity_on_hand,
          quantity_reserved,
          reorder_threshold
        )
        SELECT
          pv.id,
          CASE
            WHEN i.id IS NULL THEN ${delta}
            ELSE 0
          END,
          0,
          0
        FROM public.product_variants pv
        LEFT JOIN public.inventory i
          ON i.variant_id = pv.id
        WHERE pv.id = ${variantId}
          AND pv.is_active = true
          AND pv.is_tracked = true
          AND (
            i.id IS NOT NULL
            OR ${delta} > 0
          )

        ON CONFLICT (variant_id)
        DO UPDATE SET
          quantity_on_hand =
            public.inventory.quantity_on_hand + ${delta},
          updated_at = NOW()

        WHERE
          public.inventory.quantity_on_hand + ${delta}
          >= public.inventory.quantity_reserved

        RETURNING
          variant_id,
          quantity_on_hand,
          quantity_reserved
      ),

      logged_movement AS (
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
          ${movementType},
          ${delta},
          0,
          quantity_on_hand - ${delta},
          quantity_on_hand,
          quantity_reserved,
          quantity_reserved,
          ${reference || null},
          ${notes || null},
          ${admin.clerkUserId}
        FROM changed_inventory
        RETURNING id
      )

      SELECT id::text AS movement_id
      FROM logged_movement
    `;

    if (!Array.isArray(result) || result.length === 0) {
      return {
        success: false,
        message:
          "Stock could not be updated. The variant may be inactive or untracked, or the adjustment may reduce stock below reserved quantities. A missing inventory record can only be initialized with an increase.",
      };
    }

    revalidatePath("/admin/inventory");
    revalidatePath("/admin");
    revalidatePath("/admin/products");

    return {
      success: true,
      message: "Stock updated and movement recorded successfully.",
    };
  } catch (error) {
    console.error("Inventory adjustment failed:", error);

    return {
      success: false,
      message: "An unexpected error occurred while updating stock.",
    };
  }
}
