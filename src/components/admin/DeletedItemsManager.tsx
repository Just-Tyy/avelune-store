
"use client";

import "./deleted-items.css";

import Image from "next/image";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  ArchiveRestore,
  AlertTriangle,
  Clock3,
  Layers3,
  Package,
  Search,
  ShieldAlert,
  Trash2,
  Undo2,
} from "lucide-react";

import {
  permanentlyDeleteCollection,
  permanentlyDeleteProduct,
  restoreCollection,
  restoreProduct,
} from "@/app/admin/deleted/actions";

type DeletedProduct = {
  sku: string;
  slug: string;
  name: string;
  collection_slug: string;
  category: string;
  base_price: number | string | null;
  currency: string | null;
  status: string;
  featured: boolean;
  deleted_at: string | Date;
  deleted_source: string | null;
  deleted_collection_slug: string | null;
  deleted_previous_status: string | null;
  deleted_previous_featured: boolean | null;
  image_path: string | null;
};

type DeletedCollection = {
  slug: string;
  name: string;
  description: string | null;
  image_url: string | null;
  is_active: boolean;
  deleted_at: string | Date;
  deleted_previous_is_active: boolean | null;
  deleted_product_count: number;
};

type Props = {
  products: DeletedProduct[];
  collections: DeletedCollection[];
};

type ActionResponse = {
  success: boolean;
  message: string;
};

type Tab = "products" | "collections";

function formatDate(value: string | Date) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown date";

  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatPrice(
  amount: number | string | null,
  currency: string | null,
) {
  if (amount === null || amount === undefined) return "—";

  const value = Number(amount);

  if (!Number.isFinite(value)) return "—";

  return new Intl.NumberFormat("en", {
    style: "currency",
    currency: currency?.trim() || "USD",
    maximumFractionDigits: 2,
  }).format(value);
}

export default function DeletedItemsManager({
  products,
  collections,
}: Props) {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<Tab>("products");
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return products;

    return products.filter((product) =>
      [
        product.name,
        product.sku,
        product.slug,
        product.collection_slug,
        product.category,
        product.deleted_source,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [products, search]);

  const filteredCollections = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return collections;

    return collections.filter((collection) =>
      [
        collection.name,
        collection.slug,
        collection.description,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(query)),
    );
  }, [collections, search]);

  function runAction(
    action: () => Promise<ActionResponse>,
    confirmation?: string,
  ) {
    if (confirmation && !window.confirm(confirmation)) return;

    setNotice(null);

    startTransition(async () => {
      try {
        const result = await action();

        setNotice({
          type: result.success ? "success" : "error",
          message: result.message,
        });

        if (result.success) {
          router.refresh();
        }
      } catch {
        setNotice({
          type: "error",
          message: "Something went wrong. Please try again.",
        });
      }
    });
  }

  return (
    <main className="deleted-page">
      <header className="deleted-header">
        <div>
          <span className="deleted-eyebrow">STORE MANAGEMENT</span>
          <h1>Deleted Items</h1>
          <p>
            Review removed catalogue records, restore them, or permanently
            remove records that are no longer needed.
          </p>
        </div>

        <div className="deleted-header-icon">
          <ArchiveRestore size={25} strokeWidth={1.6} />
        </div>
      </header>

      <section className="deleted-summary">
        <article className="deleted-summary-card">
          <span className="deleted-summary-icon">
            <Package size={19} />
          </span>
          <div>
            <span className="deleted-summary-label">Deleted products</span>
            <strong>{products.length}</strong>
          </div>
        </article>

        <article className="deleted-summary-card">
          <span className="deleted-summary-icon">
            <Layers3 size={19} />
          </span>
          <div>
            <span className="deleted-summary-label">Deleted collections</span>
            <strong>{collections.length}</strong>
          </div>
        </article>

        <article className="deleted-summary-card deleted-summary-total">
          <span className="deleted-summary-icon">
            <Clock3 size={19} />
          </span>
          <div>
            <span className="deleted-summary-label">Total records</span>
            <strong>{products.length + collections.length}</strong>
          </div>
        </article>
      </section>

      <section className="deleted-workspace">
        <div className="deleted-toolbar">
          <div className="deleted-tabs">
            <button
              type="button"
              className={activeTab === "products" ? "active" : ""}
              onClick={() => {
                setActiveTab("products");
                setSearch("");
                setNotice(null);
              }}
            >
              Products <span>{products.length}</span>
            </button>

            <button
              type="button"
              className={activeTab === "collections" ? "active" : ""}
              onClick={() => {
                setActiveTab("collections");
                setSearch("");
                setNotice(null);
              }}
            >
              Collections <span>{collections.length}</span>
            </button>
          </div>

          <label className="deleted-search">
            <Search size={17} />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={
                activeTab === "products"
                  ? "Search products, SKU or collection..."
                  : "Search collections..."
              }
            />
          </label>
        </div>

        {notice && (
          <div
            className={`deleted-notice ${
              notice.type === "success" ? "is-success" : "is-error"
            }`}
            role="status"
          >
            {notice.type === "success" ? (
              <Undo2 size={17} />
            ) : (
              <AlertTriangle size={17} />
            )}
            <span>{notice.message}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss notification"
            >
              ×
            </button>
          </div>
        )}

        {activeTab === "products" ? (
          <div className="deleted-content">
            {filteredProducts.length === 0 ? (
              <div className="deleted-empty">
                <Package size={30} strokeWidth={1.4} />
                <h3>
                  {products.length === 0
                    ? "No deleted products"
                    : "No matching products"}
                </h3>
                <p>
                  {products.length === 0
                    ? "Products you delete will appear here."
                    : "Try another search term."}
                </p>
              </div>
            ) : (
              <div className="deleted-record-list">
                {filteredProducts.map((product) => {
                  const collectionDeleted =
                    product.deleted_source === "collection";

                  return (
                    <article
                      className="deleted-record"
                      key={product.sku}
                    >
                      <div className="deleted-record-main">
                        <div className="deleted-product-image">
                          {product.image_path ? (
                            <Image
                              src={product.image_path}
                              alt={product.name}
                              width={120}
                              height={160}
                              unoptimized
                            />
                          ) : (
                            <Package size={23} />
                          )}
                        </div>

                        <div className="deleted-record-info">
                          <h3>{product.name}</h3>
                          <p>
                            SKU: {product.sku}
                            <span>·</span>
                            {product.category}
                          </p>
                          <div className="deleted-record-meta">
                            <span>
                              {collectionDeleted
                                ? `Deleted with collection: ${
                                    product.deleted_collection_slug || "Unknown"
                                  }`
                                : "Individually deleted"}
                            </span>
                            <span>{formatDate(product.deleted_at)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="deleted-record-side">
                        <strong className="deleted-record-price">
                          {formatPrice(
                            product.base_price,
                            product.currency,
                          )}
                        </strong>

                        <div className="deleted-record-actions">
                          {collectionDeleted ? (
                            <span className="deleted-restore-hint">
                              Restore its collection
                            </span>
                          ) : (
                            <button
                              type="button"
                              className="deleted-action-button restore"
                              disabled={isPending}
                              onClick={() =>
                                runAction(
                                  () => restoreProduct(product.sku),
                                  `Restore "${product.name}" to your product catalogue?`,
                                )
                              }
                            >
                              <Undo2 size={15} />
                              Restore
                            </button>
                          )}

                          <button
                            type="button"
                            className="deleted-action-button permanently-delete"
                            disabled={isPending}
                            onClick={() =>
                              runAction(
                                () => permanentlyDeleteProduct(product.sku),
                                `Permanently delete "${product.name}"? This cannot be undone. Products linked to order or inventory history will be protected.`,
                              )
                            }
                          >
                            <Trash2 size={15} />
                            Delete permanently
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="deleted-content">
            {filteredCollections.length === 0 ? (
              <div className="deleted-empty">
                <Layers3 size={30} strokeWidth={1.4} />
                <h3>
                  {collections.length === 0
                    ? "No deleted collections"
                    : "No matching collections"}
                </h3>
                <p>
                  {collections.length === 0
                    ? "Deleted collections will appear here."
                    : "Try another search term."}
                </p>
              </div>
            ) : (
              <div className="deleted-record-list">
                {filteredCollections.map((collection) => (
                  <article
                    className="deleted-record"
                    key={collection.slug}
                  >
                    <div className="deleted-record-main">
                      <div className="deleted-collection-image">
                        {collection.image_url ? (
                          <Image
                            src={collection.image_url}
                            alt={collection.name}
                            width={120}
                            height={160}
                            unoptimized
                          />
                        ) : (
                          <Layers3 size={23} />
                        )}
                      </div>

                      <div className="deleted-record-info">
                        <h3>{collection.name}</h3>
                        <p>
                          /{collection.slug}
                          <span>·</span>
                          {collection.deleted_product_count} products deleted
                          with collection
                        </p>
                        <div className="deleted-record-meta">
                          <span>
                            Previous status:{" "}
                            {collection.deleted_previous_is_active
                              ? "Active"
                              : "Inactive"}
                          </span>
                          <span>{formatDate(collection.deleted_at)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="deleted-record-actions">
                      <button
                        type="button"
                        className="deleted-action-button restore"
                        disabled={isPending}
                        onClick={() =>
                          runAction(
                            () => restoreCollection(collection.slug),
                            `Restore "${collection.name}" and the products that were deleted with it?`,
                          )
                        }
                      >
                        <Undo2 size={15} />
                        Restore collection
                      </button>

                      <button
                        type="button"
                        className="deleted-action-button permanently-delete"
                        disabled={isPending}
                        onClick={() =>
                          runAction(
                            () => permanentlyDeleteCollection(collection.slug),
                            `Permanently delete "${collection.name}"? This cannot be undone. The collection can only be deleted if no products remain linked to it.`,
                          )
                        }
                      >
                        <Trash2 size={15} />
                        Delete permanently
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <aside className="deleted-safety-note">
        <ShieldAlert size={19} />
        <div>
          <strong>Permanent deletion is carefully protected</strong>
          <p>
            Products connected to historical orders or inventory movements
            cannot be permanently deleted. Collections cannot be permanently
            deleted while products remain linked to them.
          </p>
        </div>
      </aside>

      {isPending && (
        <div className="deleted-processing" role="status">
          Processing request...
        </div>
      )}
    </main>
  );
}
