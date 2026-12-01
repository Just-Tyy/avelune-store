
import Link from "next/link";
import {
  ArrowDownRight,
  ArrowUpRight,
  Boxes,
  Layers3,
  Package,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

export const instant = false;

type DashboardMetrics = {
  total_products: number;
  active_collections: number;
  active_variants: number;
  low_stock_variants: number;
};

type Movement = {
  id: string;
  movement_type: string;
  quantity_on_hand_delta: number;
  quantity_reserved_delta: number;
  reference: string | null;
  notes: string | null;
  created_at: string | Date;
  product_name: string;
  sku: string;
  size: string | null;
  color: string | null;
};

function formatMovementType(value: string) {
  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value: string | Date) {
  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export default async function AdminDashboard() {
  await requireAdmin();

  const [metricRows, movementRows] = await Promise.all([
    sql`
      SELECT
        (
          SELECT COUNT(*)::int
          FROM public.products
        ) AS total_products,

        (
          SELECT COUNT(*)::int
          FROM public.collections
          WHERE is_active = true
        ) AS active_collections,

        (
          SELECT COUNT(*)::int
          FROM public.product_variants
          WHERE is_active = true
        ) AS active_variants,

        (
          SELECT COUNT(*)::int
          FROM public.product_variants pv
          INNER JOIN public.inventory i
            ON i.variant_id = pv.id
          WHERE
            pv.is_active = true
            AND pv.is_tracked = true
            AND (i.quantity_on_hand - i.quantity_reserved) > 0
            AND (i.quantity_on_hand - i.quantity_reserved)
              <= i.reorder_threshold
        ) AS low_stock_variants
    `,
    sql`
      SELECT
        im.id::text AS id,
        im.movement_type,
        im.quantity_on_hand_delta,
        im.quantity_reserved_delta,
        im.reference,
        im.notes,
        im.created_at,
        p.name AS product_name,
        COALESCE(
          NULLIF(pv.variant_sku, ''),
          p.sku
        ) AS sku,
        pv.size,
        pv.color

      FROM public.inventory_movements im
      INNER JOIN public.product_variants pv
        ON pv.id = im.variant_id
      INNER JOIN public.products p
        ON p.sku = pv.product_sku

      ORDER BY im.created_at DESC, im.id DESC
      LIMIT 5
    `,
  ]);

  const metrics = metricRows[0] as DashboardMetrics;
  const movements = movementRows as Movement[];

  const stats = [
    {
      label: "Total products",
      value: metrics.total_products,
      detail: "Products in your catalogue",
      icon: Package,
      href: "/admin/products",
    },
    {
      label: "Active collections",
      value: metrics.active_collections,
      detail: "Visible store collections",
      icon: Layers3,
      href: "/admin/collections",
    },
    {
      label: "Active variants",
      value: metrics.active_variants,
      detail: "Active product variants",
      icon: Boxes,
      href: "/admin/products?view=variants",
    },
    {
      label: "Low-stock variants",
      value: metrics.low_stock_variants,
      detail: "At or below reorder threshold",
      icon: RefreshCw,
      href: "/admin/inventory?filter=low",
      warning: metrics.low_stock_variants > 0,
    },
  ];

  return (
    <div className="admin-dashboard">
      <section className="admin-dashboard-heading">
        <div>
          <span className="admin-eyebrow">
            AVELUNE MANAGEMENT
          </span>

          <h1>Welcome to your workspace.</h1>

          <p>
            A clear view of your catalogue and store operations.
          </p>
        </div>

        <div className="admin-dashboard-status">
          <span className="admin-status-indicator" />
          STORE DATABASE CONNECTED
        </div>
      </section>

      <section className="admin-stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <Link
              href={stat.href}
              key={stat.label}
              className={`admin-stat-card ${
                stat.warning ? "admin-stat-warning" : ""
              }`}
            >
              <div className="admin-stat-top">
                <span>{stat.label}</span>
                <Icon size={19} strokeWidth={1.6} />
              </div>

              <strong className="admin-stat-value">
                {stat.value.toLocaleString("en")}
              </strong>

              <div className="admin-stat-bottom">
                <span>{stat.detail}</span>
                <ArrowUpRight size={15} />
              </div>
            </Link>
          );
        })}
      </section>

      <section className="admin-dashboard-main-grid">
        <div className="admin-panel admin-activity-panel">
          <div className="admin-panel-heading">
            <div>
              <span className="admin-eyebrow">
                STOCK MANAGEMENT
              </span>

              <h2>Recent inventory activity</h2>
            </div>

            <span className="admin-panel-icon">
              <RefreshCw size={17} />
            </span>
          </div>

          {movements.length > 0 ? (
            <div className="admin-activity-list">
              {movements.map((movement) => {
                const delta =
                  Number(movement.quantity_on_hand_delta) +
                  Number(movement.quantity_reserved_delta);

                const positive = delta > 0;
                const negative = delta < 0;

                return (
                  <Link
                    href={`/admin/inventory?movement=${encodeURIComponent(
                      movement.id
                    )}`}
                    className="admin-activity-item"
                    key={movement.id}
                    aria-label={`View ${formatMovementType(
                      movement.movement_type
                    )} movement for ${movement.product_name}`}
                  >
                    <div
                      className={`admin-activity-symbol ${
                        positive
                          ? "is-positive"
                          : negative
                            ? "is-negative"
                            : ""
                      }`}
                    >
                      {positive ? (
                        <ArrowUpRight size={16} />
                      ) : negative ? (
                        <ArrowDownRight size={16} />
                      ) : (
                        <RefreshCw size={15} />
                      )}
                    </div>

                    <div className="admin-activity-copy">
                      <strong>
                        {formatMovementType(movement.movement_type)}
                      </strong>

                      <span>
                        {movement.reference ||
                          movement.notes ||
                          `${movement.product_name} · ${movement.sku}`}
                      </span>

                      <small>
                        {formatDate(movement.created_at)}
                      </small>
                    </div>

                    <span
                      className={`admin-activity-quantity ${
                        positive
                          ? "is-positive"
                          : negative
                            ? "is-negative"
                            : ""
                      }`}
                    >
                      {delta > 0 ? "+" : ""}
                      {delta}
                    </span>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="admin-empty-state">
              <Boxes size={24} strokeWidth={1.4} />

              <strong>No inventory activity yet</strong>

              <span>
                Stock movements will appear here when inventory
                is updated.
              </span>
            </div>
          )}
        </div>

        <div className="admin-panel admin-operations-panel">
          <div className="admin-panel-heading">
            <div>
              <span className="admin-eyebrow">
                WORKSPACE
              </span>

              <h2>Management areas</h2>
            </div>
          </div>

          <div className="admin-management-list">
            <Link
              href="/admin/products"
              className="admin-management-item"
            >
              <span className="admin-management-icon">
                <Package size={18} />
              </span>

              <div>
                <strong>Product catalogue</strong>
                <small>Products, images and pricing</small>
              </div>

              <ArrowUpRight size={16} />
            </Link>

            <Link
              href="/admin/inventory"
              className="admin-management-item"
            >
              <span className="admin-management-icon">
                <Boxes size={18} />
              </span>

              <div>
                <strong>Inventory control</strong>
                <small>Stock levels and movements</small>
              </div>

              <ArrowUpRight size={16} />
            </Link>

            <Link
              href="/admin/collections"
              className="admin-management-item"
            >
              <span className="admin-management-icon">
                <Layers3 size={18} />
              </span>

              <div>
                <strong>Collections</strong>
                <small>Organise the storefront catalogue</small>
              </div>

              <ArrowUpRight size={16} />
            </Link>
          </div>

          <Link
            href="/admin/orders"
            className="admin-panel-footer admin-panel-footer-link"
          >
            <span>View all orders</span>

            <span className="admin-panel-footer-icon">
              <ArrowUpRight size={17} />
            </span>
          </Link>
        </div>
      </section>

      <section className="admin-security-note">
        <div className="admin-security-icon">
          <ShieldCheck size={19} />
        </div>

        <div>
          <strong>Protected administration</strong>

          <p>
            Access to this workspace is restricted to authorised
            AVELUNE administrators.
          </p>
        </div>
      </section>
    </div>
  );
}
