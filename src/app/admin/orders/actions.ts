
"use server";

import { revalidatePath } from "next/cache";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

type ActionResult = {
  success: boolean;
  message: string;
};

type OrderStatus =
  | "confirmed"
  | "processing"
  | "completed";

type FulfilmentStatus =
  | "unfulfilled"
  | "partially_fulfilled"
  | "fulfilled"
  | "shipped"
  | "delivered";

async function authorizeOrderManagement() {
  const admin = await requireAdmin();

  if (admin.role !== "owner" && admin.role !== "admin") {
    throw new Error("You do not have permission to manage orders.");
  }

  return admin;
}

function parseOrderId(value: FormDataEntryValue | null) {
  const id = Number(value);

  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function refreshOrders() {
  revalidatePath("/admin/orders");
  revalidatePath("/admin");
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/products");
}

/* UPDATE ORDER STATUS */

export async function updateOrderStatus(
  formData: FormData
): Promise<ActionResult> {
  const admin = await authorizeOrderManagement();

  const orderId = parseOrderId(formData.get("orderId"));
  const newStatus = String(formData.get("status") || "") as OrderStatus;

  const allowedStatuses: OrderStatus[] = [
    "confirmed",
    "processing",
    "completed",
  ];

  if (!orderId) {
    return { success: false, message: "Invalid order reference." };
  }

  if (!allowedStatuses.includes(newStatus)) {
    return { success: false, message: "Invalid order status." };
  }

  try {
    const result = await sql`
      WITH target AS MATERIALIZED (
        SELECT id, order_status
        FROM public.orders
        WHERE id = ${orderId}
          AND order_status NOT IN ('cancelled', 'completed')
        FOR UPDATE
      ),

      changed AS (
        UPDATE public.orders AS o
        SET
          order_status = ${newStatus},
          confirmed_at = CASE
            WHEN ${newStatus} = 'confirmed'
              THEN COALESCE(o.confirmed_at, NOW())
            ELSE o.confirmed_at
          END,
          completed_at = CASE
            WHEN ${newStatus} = 'completed'
              THEN COALESCE(o.completed_at, NOW())
            ELSE o.completed_at
          END,
          updated_at = NOW()
        FROM target t
        WHERE o.id = t.id
          AND t.order_status IS DISTINCT FROM ${newStatus}
        RETURNING o.id
      ),

      history AS (
        INSERT INTO public.order_status_history (
          order_id,
          status_type,
          previous_status,
          new_status,
          note,
          changed_by
        )
        SELECT
          t.id,
          'order',
          t.order_status,
          ${newStatus},
          'Order status updated by an administrator.',
          ${admin.clerkUserId}
        FROM target t
        INNER JOIN changed c ON c.id = t.id
        RETURNING id
      )

      SELECT id::text AS id
      FROM changed
    `;

    if (!result.length) {
      return {
        success: false,
        message:
          "The order could not be updated. It may already be completed, cancelled, or unchanged.",
      };
    }

    refreshOrders();

    return {
      success: true,
      message: "Order status updated successfully.",
    };
  } catch (error) {
    console.error("Order status update failed:", error);

    return {
      success: false,
      message: "Unable to update the order status.",
    };
  }
}

/* UPDATE FULFILMENT STATUS */

export async function updateFulfilmentStatus(
  formData: FormData
): Promise<ActionResult> {
  const admin = await authorizeOrderManagement();

  const orderId = parseOrderId(formData.get("orderId"));

  const newStatus = String(
    formData.get("status") || ""
  ) as FulfilmentStatus;

  const allowedStatuses: FulfilmentStatus[] = [
    "unfulfilled",
    "partially_fulfilled",
    "fulfilled",
    "shipped",
    "delivered",
  ];

  if (!orderId) {
    return { success: false, message: "Invalid order reference." };
  }

  if (!allowedStatuses.includes(newStatus)) {
    return { success: false, message: "Invalid fulfilment status." };
  }

  try {
    const result = await sql`
      WITH target AS MATERIALIZED (
        SELECT
          id,
          fulfilment_status,
          payment_status
        FROM public.orders
        WHERE id = ${orderId}
          AND order_status <> 'cancelled'
        FOR UPDATE
      ),

      changed AS (
        UPDATE public.orders AS o
        SET
          fulfilment_status = ${newStatus},
          updated_at = NOW()
        FROM target t
        WHERE o.id = t.id
          AND t.payment_status = 'paid'
          AND t.fulfilment_status IS DISTINCT FROM ${newStatus}
        RETURNING o.id
      ),

      history AS (
        INSERT INTO public.order_status_history (
          order_id,
          status_type,
          previous_status,
          new_status,
          note,
          changed_by
        )
        SELECT
          t.id,
          'fulfilment',
          t.fulfilment_status,
          ${newStatus},
          'Fulfilment status updated by an administrator.',
          ${admin.clerkUserId}
        FROM target t
        INNER JOIN changed c ON c.id = t.id
        RETURNING id
      )

      SELECT id::text AS id
      FROM changed
    `;

    if (!result.length) {
      return {
        success: false,
        message:
          "Fulfilment could not be updated. Confirm that the order is paid and has not been cancelled.",
      };
    }

    refreshOrders();

    return {
      success: true,
      message: "Fulfilment status updated successfully.",
    };
  } catch (error) {
    console.error("Fulfilment update failed:", error);

    return {
      success: false,
      message: "Unable to update fulfilment status.",
    };
  }
}

/* SAVE INTERNAL ORDER NOTE */

export async function saveOrderInternalNote(
  formData: FormData
): Promise<ActionResult> {
  await authorizeOrderManagement();

  const orderId = parseOrderId(formData.get("orderId"));
  const note = String(formData.get("note") || "").trim();

  if (!orderId) {
    return { success: false, message: "Invalid order reference." };
  }

  if (note.length > 5000) {
    return {
      success: false,
      message: "Internal notes cannot exceed 5,000 characters.",
    };
  }

  try {
    const result = await sql`
      UPDATE public.orders
      SET
        internal_note = ${note || null},
        updated_at = NOW()
      WHERE id = ${orderId}
      RETURNING id
    `;

    if (!result.length) {
      return { success: false, message: "Order not found." };
    }

    refreshOrders();

    return {
      success: true,
      message: "Internal note saved successfully.",
    };
  } catch (error) {
    console.error("Saving order note failed:", error);

    return {
      success: false,
      message: "Unable to save the internal note.",
    };
  }
}

/* CANCEL UNPAID PENDING ORDER AND RELEASE RESERVED STOCK */

export async function cancelPendingOrder(
  formData: FormData
): Promise<ActionResult> {
  const admin = await authorizeOrderManagement();

  const orderId = parseOrderId(formData.get("orderId"));

  if (!orderId) {
    return { success: false, message: "Invalid order reference." };
  }

  try {
    const result = await sql`
      WITH target_order AS MATERIALIZED (
        SELECT
          id,
          order_number,
          order_status,
          payment_status,
          fulfilment_status
        FROM public.orders
        WHERE id = ${orderId}
          AND order_status = 'pending'
          AND payment_status = 'pending'
          AND fulfilment_status = 'unfulfilled'
        FOR UPDATE
      ),

      order_lines AS MATERIALIZED (
        SELECT
          oi.variant_id,
          SUM(oi.quantity)::integer AS quantity
        FROM public.order_items oi
        INNER JOIN target_order o
          ON o.id = oi.order_id
        GROUP BY oi.variant_id
      ),

      inventory_before AS MATERIALIZED (
        SELECT
          i.variant_id,
          i.quantity_on_hand,
          i.quantity_reserved,
          lines.quantity
        FROM public.inventory i
        INNER JOIN order_lines lines
          ON lines.variant_id = i.variant_id
        CROSS JOIN target_order
        FOR UPDATE OF i
      ),

      released AS (
        UPDATE public.inventory i
        SET
          quantity_reserved =
            i.quantity_reserved - b.quantity,
          updated_at = NOW()
        FROM inventory_before b
        WHERE i.variant_id = b.variant_id

          AND b.quantity_reserved >= b.quantity

          AND (SELECT COUNT(*) FROM order_lines) > 0

          AND (
            SELECT COUNT(*) FROM inventory_before
          ) = (
            SELECT COUNT(*) FROM order_lines
          )

          AND (
            SELECT COUNT(*)
            FROM inventory_before checked
            WHERE checked.quantity_reserved >= checked.quantity
          ) = (
            SELECT COUNT(*) FROM order_lines
          )

        RETURNING
          i.variant_id,
          i.quantity_on_hand,
          i.quantity_reserved,
          b.quantity,
          b.quantity_on_hand AS old_on_hand,
          b.quantity_reserved AS old_reserved
      ),

      movements AS (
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
          r.variant_id,
          'reservation_release',
          0,
          -r.quantity,
          r.old_on_hand,
          r.quantity_on_hand,
          r.old_reserved,
          r.quantity_reserved,
          o.order_number,
          'Stock reservation released following administrator cancellation.',
          ${admin.clerkUserId}
        FROM released r
        CROSS JOIN target_order o
        RETURNING id
      ),

      cancelled AS (
        UPDATE public.orders o
        SET
          order_status = 'cancelled',
          cancelled_at = NOW(),
          updated_at = NOW()
        FROM target_order t
        WHERE o.id = t.id

          AND (SELECT COUNT(*) FROM released) > 0

          AND (
            SELECT COUNT(*) FROM released
          ) = (
            SELECT COUNT(*) FROM order_lines
          )

          AND (
            SELECT COUNT(*) FROM movements
          ) = (
            SELECT COUNT(*) FROM order_lines
          )

        RETURNING
          o.id,
          t.order_status AS previous_status
      ),

      history AS (
        INSERT INTO public.order_status_history (
          order_id,
          status_type,
          previous_status,
          new_status,
          note,
          changed_by
        )
        SELECT
          c.id,
          'order',
          c.previous_status,
          'cancelled',
          'Unpaid pending order cancelled. Reserved stock released.',
          ${admin.clerkUserId}
        FROM cancelled c
        RETURNING id
      )

      SELECT c.id::text AS id
      FROM cancelled c
      INNER JOIN history h ON true
    `;

    if (!result.length) {
      return {
        success: false,
        message:
          "Cancellation was not completed. This order may already be paid, no longer pending, or its stock reservation could not be safely verified.",
      };
    }

    refreshOrders();

    return {
      success: true,
      message:
        "Order cancelled and reserved stock released successfully.",
    };
  } catch (error) {
    console.error("Order cancellation failed:", error);

    return {
      success: false,
      message:
        "Unable to cancel this order safely. No changes should be assumed.",
    };
  }
}
