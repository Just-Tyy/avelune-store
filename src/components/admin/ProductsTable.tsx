
"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Search,
  SlidersHorizontal,
  Package,
  ArrowUpDown,
  Star,
  Layers3,
  Tag,
  CircleDot,
  ChevronDown,
  Check,
  Boxes,
  ArrowLeft,
  X,
} from "lucide-react";

import type { LucideIcon } from "lucide-react";

import { deleteProduct } from "@/app/admin/products/actions";

export type AdminProduct = {
  sku: string;
  slug: string;
  name: string;
  collection_slug: string | null;
  collection_name: string | null;
  category: string | null;
  base_price: string | number;
  currency: string;
  status: string;
  featured: boolean;
  updated_at: string | Date;
  image_path: string | null;
  active_variant_count: number;
};

export type AdminVariant = {
  id: string;
  product_sku: string;
  variant_sku: string;
  product_name: string;
  product_slug: string;
  size: string | null;
  color: string | null;
  is_tracked: boolean;
  quantity_on_hand: string | number | null;
  quantity_reserved: string | number | null;
  reorder_threshold: string | number | null;
};

type ProductsTableProps = {
  view?: "products" | "variants";
  products?: AdminProduct[] | null;
  variants?: AdminVariant[] | null;
  canManage?: boolean;
};

type FilterOption = {
  value: string;
  label: string;
};

type FilterDropdownProps = {
  label: string;
  value: string;
  options: FilterOption[];
  icon: LucideIcon;
  onChange: (value: string) => void;
};

const EMPTY_PRODUCTS: AdminProduct[] = [];
const EMPTY_VARIANTS: AdminVariant[] = [];

function formatPrice(price: string | number, currency: string) {
  const amount = Number(price);

  if (!Number.isFinite(amount)) {
    return `${currency} ${price}`;
  }

  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en")}`;
  }
}

function formatDate(value: string | Date) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function statusClass(status: string) {
  return String(status || "unknown")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function getVariantStock(variant: AdminVariant) {
  if (!variant.is_tracked) {
    return {
      label: "Untracked",
      className: "status-untracked",
      available: null as number | null,
    };
  }

  if (variant.quantity_on_hand === null) {
    return {
      label: "Needs setup",
      className: "status-setup",
      available: null as number | null,
    };
  }

  const onHand = Number(variant.quantity_on_hand || 0);
  const reserved = Number(variant.quantity_reserved || 0);
  const threshold = Number(variant.reorder_threshold || 0);
  const available = onHand - reserved;

  if (available <= 0) {
    return {
      label: "Out of stock",
      className: "status-out",
      available,
    };
  }

  if (available <= threshold) {
    return {
      label: "Low stock",
      className: "status-low",
      available,
    };
  }

  return {
    label: "In stock",
    className: "status-healthy",
    available,
  };
}

function FilterDropdown({
  label,
  value,
  options,
  icon: Icon,
  onChange,
}: FilterDropdownProps) {
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const selectedOption =
    options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  function chooseOption(optionValue: string) {
    onChange(optionValue);
    setOpen(false);
  }

  return (
    <div
      className={`admin-filter-dropdown ${
        open ? "is-open" : ""
      } ${value !== options[0]?.value ? "has-selection" : ""}`}
      ref={dropdownRef}
    >
      <button
        type="button"
        className="admin-filter-trigger"
        aria-label={`${label}: ${selectedOption?.label ?? ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((current) => !current)}
      >
        <span className="admin-filter-icon">
          <Icon size={15} strokeWidth={1.7} />
        </span>

        <span className="admin-filter-value">
          <small>{label}</small>
          <strong>{selectedOption?.label ?? "Select"}</strong>
        </span>

        <span className="admin-filter-chevron">
          <ChevronDown size={15} strokeWidth={1.8} />
        </span>
      </button>

      {open && (
        <div
          className="admin-filter-menu"
          id={menuId}
          role="listbox"
          aria-label={label}
        >
          <div className="admin-filter-menu-heading">
            <span>{label}</span>
            <small>SELECT AN OPTION</small>
          </div>

          <div className="admin-filter-menu-options">
            {options.map((option) => {
              const selected = option.value === value;

              return (
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  key={option.value}
                  className={`admin-filter-option ${
                    selected ? "is-selected" : ""
                  }`}
                  onClick={() => chooseOption(option.value)}
                >
                  <span className="admin-filter-option-label">
                    {option.label}
                  </span>

                  <span className="admin-filter-option-check">
                    {selected && (
                      <Check size={13} strokeWidth={2.2} />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="admin-filter-menu-footer">
            <span>AVELUNE</span>
            <span>{options.length} OPTIONS</span>
          </div>
        </div>
      )}
    </div>
  );
}

function ActiveVariantsTable({
  variants,
}: {
  variants: AdminVariant[];
}) {
  return (
    <div className="admin-products-page">
      <section className="admin-products-heading">
        <div>
          <span className="admin-eyebrow">
            CATALOGUE MANAGEMENT
          </span>

          <h1>Active variants</h1>

          <p>
            Review every active product variant and its current
            inventory tracking status.
          </p>
        </div>

        <div className="admin-products-total">
          <Boxes size={17} />

          <span>
            {variants.length.toLocaleString("en")} ACTIVE VARIANTS
          </span>
        </div>
      </section>

      <div className="admin-products-results">
        <Link
          href="/admin/products"
          className="admin-product-clear"
        >
          <ArrowLeft size={14} />
          Back to products
        </Link>

        <span>
          Showing <strong>{variants.length}</strong> active{" "}
          {variants.length === 1 ? "variant" : "variants"}
        </span>
      </div>

      <section className="admin-products-table-wrap">
        {variants.length > 0 ? (
          <table className="admin-products-table admin-table-premium products-mobile-card-table">
            <thead>
              <tr>
                <th className="products-number-column">#</th>
                <th>PRODUCT</th>
                <th>VARIANT SKU</th>
                <th>SIZE</th>
                <th>COLOUR</th>
                <th>ON HAND</th>
                <th>RESERVED</th>
                <th>AVAILABLE</th>
                <th>STOCK STATUS</th>
              </tr>
            </thead>

            <tbody>
              {variants.map((variant, index) => {
                const stock = getVariantStock(variant);

                const onHand =
                  variant.quantity_on_hand === null
                    ? null
                    : Number(variant.quantity_on_hand);

                const reserved =
                  variant.quantity_reserved === null
                    ? null
                    : Number(variant.quantity_reserved);

                return (
                  <tr
                    key={variant.id}
                    className="products-premium-row"
                  >
                    <td
                      data-label="#"
                      className="products-cell-center products-row-number"
                    >
                      {String(index + 1).padStart(2, "0")}
                    </td>

                    <td
                      data-label="PRODUCT"
                      className="products-cell-center"
                    >
                      <div className="admin-product-name">
                        <strong>{variant.product_name}</strong>
                        <span>{variant.product_sku}</span>
                      </div>
                    </td>

                    <td
                      data-label="VARIANT SKU"
                      className="products-cell-center"
                    >
                      <span className="admin-product-sku">
                        {variant.variant_sku}
                      </span>
                    </td>

                    <td
                      data-label="SIZE"
                      className="products-cell-center"
                    >
                      {variant.size || "—"}
                    </td>

                    <td
                      data-label="COLOUR"
                      className="products-cell-center"
                    >
                      {variant.color || "—"}
                    </td>

                    <td
                      data-label="ON HAND"
                      className="products-cell-center"
                    >
                      {onHand === null
                        ? "—"
                        : onHand.toLocaleString("en")}
                    </td>

                    <td
                      data-label="RESERVED"
                      className="products-cell-center"
                    >
                      {reserved === null
                        ? "—"
                        : reserved.toLocaleString("en")}
                    </td>

                    <td
                      data-label="AVAILABLE"
                      className="products-cell-center"
                    >
                      {stock.available === null
                        ? "—"
                        : stock.available.toLocaleString("en")}
                    </td>

                    <td
                      data-label="STOCK STATUS"
                      className="products-cell-center"
                    >
                      <span
                        className={`admin-product-status ${stock.className}`}
                      >
                        {stock.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="admin-products-empty">
            <Boxes size={28} strokeWidth={1.3} />

            <strong>No active variants found</strong>

            <p>
              Active product variants will appear here when they
              are available in your catalogue.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}

export default function ProductsTable({
  view = "products",
  products,
  variants,
  canManage = false,
}: ProductsTableProps) {
  const router = useRouter();

  const safeProducts = Array.isArray(products)
    ? products
    : EMPTY_PRODUCTS;

  const safeVariants = Array.isArray(variants)
    ? variants
    : EMPTY_VARIANTS;

  const [search, setSearch] = useState("");
  const [collection, setCollection] = useState("all");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [sort, setSort] = useState("updated");

  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const collections = useMemo(() => {
    const collectionMap = new Map<string, string>();

    safeProducts.forEach((product) => {
      const slug = String(product.collection_slug || "").trim();

      if (slug) {
        collectionMap.set(
          slug,
          String(product.collection_name || slug).trim(),
        );
      }
    });

    return Array.from(
      collectionMap,
      ([slug, name]) => ({ slug, name }),
    ).sort((a, b) => a.name.localeCompare(b.name));
  }, [safeProducts]);

  const categories = useMemo(() => {
    const categoryMap = new Map<string, string>();

    safeProducts.forEach((product) => {
      const value = String(product.category || "").trim();

      if (value) {
        const normalized = value.toLowerCase();

        if (!categoryMap.has(normalized)) {
          categoryMap.set(normalized, value);
        }
      }
    });

    return Array.from(categoryMap.values()).sort((a, b) =>
      a.localeCompare(b),
    );
  }, [safeProducts]);

  const statuses = useMemo(
    () =>
      Array.from(
        new Set(
          safeProducts
            .map((product) => String(product.status || "").trim())
            .filter(Boolean),
        ),
      ).sort(),
    [safeProducts],
  );

  const filteredProducts = useMemo(() => {
    const searchTerms = search
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const selectedCollection = collection.trim().toLowerCase();
    const selectedCategory = category.trim().toLowerCase();
    const selectedStatus = status.trim().toLowerCase();

    const result = safeProducts.filter((product) => {
      const searchableText = [
        product.name,
        product.sku,
        product.slug,
        product.category,
        product.collection_name,
        product.collection_slug,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const productCollection = String(
        product.collection_slug || "",
      ).trim().toLowerCase();

      const productCategory = String(
        product.category || "",
      ).trim().toLowerCase();

      const productStatus = String(
        product.status || "",
      ).trim().toLowerCase();

      const matchesSearch = searchTerms.every((term) =>
        searchableText.includes(term),
      );

      const matchesCollection =
        collection === "all" ||
        productCollection === selectedCollection;

      const matchesCategory =
        category === "all" ||
        productCategory === selectedCategory;

      const matchesStatus =
        status === "all" ||
        productStatus === selectedStatus;

      return (
        matchesSearch &&
        matchesCollection &&
        matchesCategory &&
        matchesStatus
      );
    });

    return result.sort((a, b) => {
      if (sort === "name") {
        return String(a.name || "").localeCompare(
          String(b.name || ""),
        );
      }

      if (sort === "price-low") {
        return Number(a.base_price) - Number(b.base_price);
      }

      if (sort === "price-high") {
        return Number(b.base_price) - Number(a.base_price);
      }

      if (sort === "updated") {
        return (
          new Date(b.updated_at).getTime() -
          new Date(a.updated_at).getTime()
        );
      }

      return 0;
    });
  }, [safeProducts, search, collection, category, status, sort]);

  const hasFilters =
    search.trim() !== "" ||
    collection !== "all" ||
    category !== "all" ||
    status !== "all";

  function clearFilters() {
    setSearch("");
    setCollection("all");
    setCategory("all");
    setStatus("all");
    setSort("updated");
  }

  function handleDeleteProduct(product: AdminProduct) {
    if (!canManage || isPending) return;

    const confirmed = window.confirm(
      `Delete "${product.name}" (${product.sku})?\n\nThis product will be removed from the active catalogue and moved to Deleted Items.\n\nIts variants, inventory records, stock movement history, reviews and historical customer order records will be preserved.\n\nContinue?`,
    );

    if (!confirmed) return;

    setFeedback("");
    setError("");

    startTransition(async () => {
      try {
        const result = await deleteProduct(product.sku);

        if (!result.success) {
          setError(result.message);
          return;
        }

        setFeedback(result.message);
        router.refresh();
      } catch {
        setError(
          "Could not delete this product. Please try again.",
        );
      }
    });
  }

  const collectionOptions: FilterOption[] = [
    { value: "all", label: "All collections" },
    ...collections.map((item) => ({
      value: item.slug,
      label: item.name,
    })),
  ];

  const categoryOptions: FilterOption[] = [
    { value: "all", label: "All categories" },
    ...categories.map((item) => ({
      value: item,
      label: item,
    })),
  ];

  const statusOptions: FilterOption[] = [
    { value: "all", label: "All statuses" },
    ...statuses.map((item) => ({
      value: item,
      label: item.replaceAll("_", " "),
    })),
  ];

  const sortOptions: FilterOption[] = [
    { value: "updated", label: "Recently updated" },
    { value: "name", label: "Name: A–Z" },
    { value: "price-low", label: "Price: low to high" },
    { value: "price-high", label: "Price: high to low" },
  ];

  if (view === "variants") {
    return <ActiveVariantsTable variants={safeVariants} />;
  }

  return (
    <div className="admin-products-page">
      <section className="admin-products-heading">
        <div>
          <span className="admin-eyebrow">
            CATALOGUE MANAGEMENT
          </span>

          <h1>Products</h1>

          <p>
            Manage and review the products that make up
            the AVELUNE collection.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div className="admin-products-total">
            <Package size={17} />

            <span>
              {safeProducts.length.toLocaleString("en")} PRODUCTS
            </span>
          </div>

          {canManage && (
            <Link
              href="/admin/products/new"
              className="admin-inventory-approved-primary products-premium-action"
            >
              + Add Product
            </Link>
          )}
        </div>
      </section>

      {feedback && (
        <div className="collections-feedback" role="status">
          <Check size={16} />
          {feedback}

          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setFeedback("")}
          >
            <X size={15} />
          </button>
        </div>
      )}

      {error && (
        <div className="collections-error" role="alert">
          {error}

          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setError("")}
          >
            <X size={15} />
          </button>
        </div>
      )}

      <section className="admin-products-toolbar">
        <div className="admin-product-search">
          <Search size={17} />

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name, SKU, category or collection..."
            aria-label="Search products"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Clear search"
            >
              ×
            </button>
          )}
        </div>

        <div className="admin-product-filter-heading">
          <SlidersHorizontal size={15} />
          <span>FILTERS</span>
        </div>

        <div className="admin-product-filters">
          <FilterDropdown
            label="Collection"
            value={collection}
            options={collectionOptions}
            icon={Layers3}
            onChange={setCollection}
          />

          <FilterDropdown
            label="Category"
            value={category}
            options={categoryOptions}
            icon={Tag}
            onChange={setCategory}
          />

          <FilterDropdown
            label="Status"
            value={status}
            options={statusOptions}
            icon={CircleDot}
            onChange={setStatus}
          />

          <FilterDropdown
            label="Sort by"
            value={sort}
            options={sortOptions}
            icon={ArrowUpDown}
            onChange={setSort}
          />
        </div>

        {hasFilters && (
          <button
            type="button"
            className="admin-product-clear"
            onClick={clearFilters}
          >
            Clear filters
          </button>
        )}
      </section>

      <div className="admin-products-results">
        <span>
          Showing <strong>{filteredProducts.length}</strong> of{" "}
          <strong>{safeProducts.length}</strong> products
        </span>

        <span>
          <ArrowUpDown size={13} />

          SORTED BY{" "}
          {sort === "updated"
            ? "RECENTLY UPDATED"
            : sort.replaceAll("-", " ").toUpperCase()}
        </span>
      </div>

      <section className="admin-products-table-wrap">
        {filteredProducts.length > 0 ? (
          <table className="admin-products-table admin-table-premium">
            <thead>
              <tr>
                <th className="products-number-column">#</th>
                <th>PRODUCT</th>
                <th>SKU</th>
                <th>COLLECTION</th>
                <th>PRICE</th>
                <th>VARIANTS</th>
                <th>STATUS</th>
                <th>UPDATED</th>
                {canManage && <th>ACTIONS</th>}
              </tr>
            </thead>

            <tbody>
              {filteredProducts.map((product, index) => (
                <tr key={product.sku} className="products-premium-row">
                  <td
                    data-label="#"
                    className="products-cell-center products-row-number"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </td>

                  <td
                    data-label="PRODUCT"
                    className="products-cell-center"
                  >
                    <div className="admin-product-identity products-identity-centered">
                      <div className="admin-product-image">
                        {product.image_path ? (
                          <Image
                            src={product.image_path}
                            alt={product.name || "Product image"}
                            fill
                            sizes="64px"
                            unoptimized
                          />
                        ) : (
                          <Package
                            size={20}
                            strokeWidth={1.4}
                          />
                        )}
                      </div>

                      <div className="admin-product-name">
                        <strong>{product.name}</strong>

                        <span>
                          {product.category || "Uncategorised"}
                        </span>

                        {product.featured && (
                          <small>
                            <Star size={11} />
                            FEATURED
                          </small>
                        )}
                      </div>
                    </div>
                  </td>

                  <td
                    data-label="SKU"
                    className="products-cell-center"
                  >
                    <span className="admin-product-sku">
                      {product.sku}
                    </span>
                  </td>

                  <td
                    data-label="COLLECTION"
                    className="products-cell-center"
                  >
                    {product.collection_name || "—"}
                  </td>

                  <td
                    data-label="PRICE"
                    className="products-cell-center"
                  >
                    <strong className="admin-product-price">
                      {formatPrice(
                        product.base_price,
                        product.currency || "NGN",
                      )}
                    </strong>
                  </td>

                  <td
                    data-label="VARIANTS"
                    className="products-cell-center"
                  >
                    {Number(product.active_variant_count || 0)}
                  </td>

                  <td
                    data-label="STATUS"
                    className="products-cell-center"
                  >
                    <span
                      className={`admin-product-status status-${statusClass(
                        product.status,
                      )}`}
                    >
                      {String(product.status || "unknown").replaceAll(
                        "_",
                        " ",
                      )}
                    </span>
                  </td>

                  <td
                    data-label="UPDATED"
                    className="products-cell-center"
                  >
                    <span className="admin-product-date">
                      {formatDate(product.updated_at)}
                    </span>
                  </td>

                  {canManage && (
                    <td
                      data-label="ACTIONS"
                      className="products-cell-center"
                    >
                      <div className="products-table-actions">
                        <Link
                          href={`/admin/products/${encodeURIComponent(
                            product.sku,
                          )}`}
                          className="admin-inventory-approved-primary products-premium-action"
                          aria-disabled={isPending}
                          style={{
                            pointerEvents: isPending ? "none" : "auto",
                            opacity: isPending ? 0.6 : 1,
                          }}
                        >
                          Edit Product
                        </Link>

                        <button
                          type="button"
                          className="admin-inventory-approved-primary products-premium-action"
                          onClick={() => handleDeleteProduct(product)}
                          disabled={isPending}
                          title={`Delete ${product.name}`}
                          aria-label={`Delete ${product.name}`}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="admin-products-empty">
            <Package size={28} strokeWidth={1.3} />

            <strong>
              {safeProducts.length === 0
                ? "Your catalogue is empty"
                : "No matching products"}
            </strong>

            <p>
              {safeProducts.length === 0
                ? "Products added to your store will appear here."
                : "Try adjusting your search or filters."}
            </p>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
              >
                Clear all filters
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
