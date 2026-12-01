
"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import type { LucideIcon } from "lucide-react";

import {
  ShoppingBag,
  Clock3,
  PackageCheck,
  Wallet,
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  ReceiptText,
  RefreshCw,
  X,
  Sparkles,
  ChevronDown,
  Check,
} from "lucide-react";

export type OrdersSummary = {
  total_orders: number;
  pending_orders: number;
  processing_orders: number;
  completed_orders: number;
};

export type CurrencyRevenue = {
  currency: string;
  amount: string | number;
};

export type AdminOrder = {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  currency: string;
  total_amount: string | number;
  order_status: string;
  payment_status: string | null;
  fulfilment_status: string;
  created_at: string | Date;
  item_count: number;
  payment_method: string | null;
};

type OrdersTableProps = {
  summary: OrdersSummary;
  orders: AdminOrder[];
  paidRevenueByCurrency: CurrencyRevenue[];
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

const EMPTY_ORDERS: AdminOrder[] = [];

function formatMoney(amount: string | number, currency: string) {
  const value = Number(amount);

  if (!Number.isFinite(value)) return "—";

  const currencyCode = String(currency || "NGN").trim().toUpperCase();

  return `${value.toLocaleString("en", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${currencyCode}`;
}

function formatDate(value: string | Date) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatStatus(value: string | null | undefined) {
  if (!value) return "Not recorded";

  return value
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusClass(value: string | null | undefined) {
  return String(value || "unrecorded")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/* REUSABLE AVELUNE PREMIUM FILTER DROPDOWN */

function FilterDropdown({
  label,
  value,
  options,
  icon: Icon,
  onChange,
}: FilterDropdownProps) {
  const dropdownId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const selectedOption =
    options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  function handleSelect(optionValue: string) {
    onChange(optionValue);
    setIsOpen(false);
  }

  return (
    <div
      className={`admin-filter-dropdown${isOpen ? " is-open" : ""}`}
      ref={dropdownRef}
    >
      <button
        type="button"
        className="admin-filter-trigger"
        onClick={() => setIsOpen((current) => !current)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls={dropdownId}
      >
        <span className="admin-filter-icon">
          <Icon size={15} strokeWidth={1.7} />
        </span>

        <span className="admin-filter-value">
          <span className="admin-filter-label">{label}</span>
          <strong>{selectedOption?.label ?? "Select an option"}</strong>
        </span>

        <ChevronDown
          size={15}
          className="admin-filter-chevron"
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          className="admin-filter-menu"
          id={dropdownId}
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
                  key={option.value}
                  className={`admin-filter-option${
                    selected ? " is-selected" : ""
                  }`}
                  onClick={() => handleSelect(option.value)}
                  role="option"
                  aria-selected={selected}
                >
                  <span className="admin-filter-option-label">
                    {option.label}
                  </span>

                  <span className="admin-filter-option-check">
                    {selected && (
                      <Check size={14} strokeWidth={2} />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="admin-filter-menu-footer">
            <span>AVELUNE</span>
            <span>
              {options.length}{" "}
              {options.length === 1 ? "OPTION" : "OPTIONS"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ORDER SUMMARY CARD */

function SummaryCard({
  label,
  value,
  description,
  icon: Icon,
  tone,
  onClick,
  active,
}: {
  label: string;
  value: string;
  description: string;
  icon: LucideIcon;
  tone: string;
  onClick: () => void;
  active: boolean;
}) {
  return (
    <button
      type="button"
      className={`ordersSummaryCard${
        active ? " ordersSummaryCard--active" : ""
      }`}
      onClick={onClick}
      aria-pressed={active}
    >
      <span className="ordersSummaryTop">
        <span className="ordersSummaryLabel">{label}</span>
        <span className={`ordersSummaryIcon ordersTone-${tone}`}>
          <Icon size={19} strokeWidth={1.7} />
        </span>
      </span>

      <strong className="ordersSummaryValue">{value}</strong>
      <span className="ordersSummaryDescription">{description}</span>

      <span className="ordersSummaryAction">
        View orders <span aria-hidden="true">↗</span>
      </span>
    </button>
  );
}

/* PAID REVENUE SUMMARY CARD */

function RevenueSummaryCard({
  revenues,
  onClick,
  active,
}: {
  revenues: CurrencyRevenue[];
  onClick: () => void;
  active: boolean;
}) {
  const currencies = Array.isArray(revenues) ? revenues : [];

  return (
    <button
      type="button"
      className={`ordersSummaryCard ordersRevenueCard${
        active ? " ordersSummaryCard--active" : ""
      }`}
      onClick={onClick}
      aria-pressed={active}
    >
      <span className="ordersSummaryTop">
        <span className="ordersSummaryLabel">Paid revenue</span>
        <span className="ordersSummaryIcon ordersTone-revenue">
          <Wallet size={19} strokeWidth={1.7} />
        </span>
      </span>

      <span className="ordersRevenueList">
        {currencies.length > 0 ? (
          currencies.map((item) => (
            <span className="ordersRevenueLine" key={item.currency}>
              <span className="ordersRevenueCurrency">
                {item.currency}
              </span>
              <strong className="ordersRevenueAmount">
                {formatMoney(item.amount, item.currency)}
              </strong>
            </span>
          ))
        ) : (
          <span className="ordersRevenueEmpty">
            No paid revenue yet
          </span>
        )}
      </span>

      <span className="ordersSummaryDescription">
        Paid orders grouped by currency
      </span>

      <span className="ordersSummaryAction">
        View orders <span aria-hidden="true">↗</span>
      </span>
    </button>
  );
}

/* ORDERS TABLE */

export default function OrdersTable({
  summary,
  orders,
  paidRevenueByCurrency,
}: OrdersTableProps) {
  const [search, setSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [sort, setSort] = useState("newest");

  const safeSummary: OrdersSummary = summary ?? {
    total_orders: 0,
    pending_orders: 0,
    processing_orders: 0,
    completed_orders: 0,
  };

  const safeOrders = Array.isArray(orders)
    ? orders
    : EMPTY_ORDERS;

  const safePaidRevenue = Array.isArray(paidRevenueByCurrency)
    ? paidRevenueByCurrency
    : [];

  const filteredOrders = useMemo(() => {
    const terms = search.trim().toLowerCase().split(/\s+/).filter(Boolean);

    const result = safeOrders.filter((order) => {
      const searchable = [
        order.order_number,
        order.customer_name,
        order.customer_email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = terms.every((term) =>
        searchable.includes(term)
      );

      const matchesOrderStatus =
        orderStatus === "all" ||
        order.order_status === orderStatus ||
        (orderStatus === "in_progress" &&
          ["confirmed", "processing"].includes(order.order_status));

      const matchesPaymentStatus =
        paymentStatus === "all" ||
        (order.payment_status || "unrecorded") === paymentStatus;

      return (
        matchesSearch &&
        matchesOrderStatus &&
        matchesPaymentStatus
      );
    });

    return result.sort((a, b) => {
      if (sort === "oldest") {
        return (
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime()
        );
      }

      if (sort === "highest") {
        return Number(b.total_amount) - Number(a.total_amount);
      }

      if (sort === "lowest") {
        return Number(a.total_amount) - Number(b.total_amount);
      }

      return (
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
      );
    });
  }, [safeOrders, search, orderStatus, paymentStatus, sort]);

  const hasFilters =
    search.trim() !== "" ||
    orderStatus !== "all" ||
    paymentStatus !== "all";

  function clearFilters() {
    setSearch("");
    setOrderStatus("all");
    setPaymentStatus("all");
    setSort("newest");
  }

  function showAllOrders() {
    clearFilters();
  }

  function showPendingOrders() {
    setSearch("");
    setOrderStatus("pending");
    setPaymentStatus("all");
    setSort("newest");
  }

  function showProcessingOrders() {
    setSearch("");
    setOrderStatus("in_progress");
    setPaymentStatus("all");
    setSort("newest");
  }

  function showPaidOrders() {
    setSearch("");
    setOrderStatus("all");
    setPaymentStatus("paid");
    setSort("newest");
  }

  const orderStatusOptions = [
    { value: "all", label: "All order statuses" },
    { value: "pending", label: "Pending" },
    { value: "confirmed", label: "Confirmed" },
    { value: "processing", label: "Processing" },
    { value: "in_progress", label: "Confirmed & Processing" },
    { value: "shipped", label: "Shipped" },
    { value: "delivered", label: "Delivered" },
    { value: "cancelled", label: "Cancelled" },
    { value: "returned", label: "Returned" },
  ];

  const paymentStatusOptions = [
    { value: "all", label: "All payment statuses" },
    { value: "pending", label: "Pending" },
    { value: "authorized", label: "Authorized" },
    { value: "paid", label: "Paid" },
    { value: "failed", label: "Failed" },
    { value: "partially_refunded", label: "Partially refunded" },
    { value: "refunded", label: "Refunded" },
    { value: "cancelled", label: "Cancelled" },
    { value: "unrecorded", label: "Not recorded" },
  ];

  const sortOptions = [
    { value: "newest", label: "Newest first" },
    { value: "oldest", label: "Oldest first" },
    { value: "highest", label: "Highest value" },
    { value: "lowest", label: "Lowest value" },
  ];

  const isEmptyStore = safeOrders.length === 0;

  return (
    <div className="ordersPage">
      <section className="ordersHeading">
        <div className="ordersHeadingContent">
          <span className="ordersEyebrow">
            COMMERCE MANAGEMENT
          </span>

          <h1>Orders</h1>

          <p>
            Review customer purchases, monitor payments and manage
            order fulfilment across AVELUNE.
          </p>
        </div>

        <div className="ordersTotalBadge">
          <ShoppingBag size={17} strokeWidth={1.7} />

          <span className="ordersResultCount">
            {Number(safeSummary.total_orders || 0).toLocaleString("en")}
            {" "}TOTAL ORDERS
          </span>
        </div>
      </section>

      <section className="ordersSummaryGrid">
        <SummaryCard
          label="Total orders"
          value={Number(safeSummary.total_orders || 0).toLocaleString("en")}
          description="All recorded purchases"
          icon={ShoppingBag}
          tone="neutral"
          onClick={showAllOrders}
          active={
            orderStatus === "all" &&
            paymentStatus === "all" &&
            !search.trim()
          }
        />

        <SummaryCard
          label="Awaiting action"
          value={Number(safeSummary.pending_orders || 0).toLocaleString("en")}
          description="Orders awaiting confirmation"
          icon={Clock3}
          tone="pending"
          onClick={showPendingOrders}
          active={
            orderStatus === "pending" &&
            paymentStatus === "all"
          }
        />

        <SummaryCard
          label="Processing"
          value={Number(safeSummary.processing_orders || 0).toLocaleString("en")}
          description="Confirmed or being prepared"
          icon={PackageCheck}
          tone="processing"
          onClick={showProcessingOrders}
          active={
            orderStatus === "in_progress" &&
            paymentStatus === "all"
          }
        />

        <RevenueSummaryCard
          revenues={safePaidRevenue}
          onClick={showPaidOrders}
          active={paymentStatus === "paid"}
        />
      </section>

      <section className="ordersManagement">
        <div className="ordersSectionHeading">
          <div>
            <span className="ordersEyebrow">
              ORDER MANAGEMENT
            </span>

            <h2>All orders</h2>

            <p>
              Search and review customer orders and their current status.
            </p>
          </div>

          <span className="ordersResultCount">
            {filteredOrders.length.toLocaleString("en")} RESULTS
          </span>
        </div>

        <div className="ordersToolbar">
          <label className="ordersSearch admin-product-search">
            <Search size={17} strokeWidth={1.8} />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search order number, customer or email..."
              aria-label="Search orders"
            />

            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <X size={15} />
              </button>
            )}
          </label>

          <div className="ordersFilterHeading">
            <SlidersHorizontal size={15} />
            <span>FILTERS</span>
          </div>

          <div className="ordersFilters">
            <FilterDropdown
              label="Order status"
              value={orderStatus}
              options={orderStatusOptions}
              icon={PackageCheck}
              onChange={setOrderStatus}
            />

            <FilterDropdown
              label="Payment status"
              value={paymentStatus}
              options={paymentStatusOptions}
              icon={Wallet}
              onChange={setPaymentStatus}
            />

            <FilterDropdown
              label="Sort orders"
              value={sort}
              options={sortOptions}
              icon={ArrowUpDown}
              onChange={setSort}
            />
          </div>

          {hasFilters && (
            <button
              type="button"
              className="ordersClearButton"
              onClick={clearFilters}
            >
              <RefreshCw size={13} />
              Clear filters
            </button>
          )}
        </div>

        <div className="ordersTableMeta">
          <span>
            Showing <strong>{filteredOrders.length}</strong> of{" "}
            <strong>{safeOrders.length}</strong> orders
          </span>

          <span>
            <ArrowUpDown size={13} />

            {sort === "newest"
              ? "NEWEST FIRST"
              : sort.toUpperCase().replaceAll("-", " ")}
          </span>
        </div>

        <div className="ordersTableWrap">
          {filteredOrders.length > 0 ? (
            <table className="ordersTable">
              <thead>
                <tr>
                  <th>ORDER</th>
                  <th>CUSTOMER</th>
                  <th>DATE</th>
                  <th>ITEMS</th>
                  <th>TOTAL</th>
                  <th>PAYMENT</th>
                  <th>ORDER STATUS</th>
                  <th>FULFILMENT</th>
                </tr>
              </thead>

              <tbody>
                {filteredOrders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong className="ordersOrderNumber">
                        {order.order_number}
                      </strong>
                    </td>

                    <td>
                      <div className="ordersCustomer">
                        <strong>
                          {order.customer_name || "Customer"}
                        </strong>

                        <span>
                          {order.customer_email || "No email recorded"}
                        </span>
                      </div>
                    </td>

                    <td>{formatDate(order.created_at)}</td>

                    <td>{Number(order.item_count || 0)}</td>

                    <td>
                      <strong className="ordersAmount">
                        {formatMoney(
                          order.total_amount,
                          order.currency
                        )}
                      </strong>
                    </td>

                    <td>
                      <span
                        className={`ordersStatus ordersStatus--${statusClass(
                          order.payment_status
                        )}`}
                      >
                        {formatStatus(order.payment_status)}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`ordersStatus ordersStatus--${statusClass(
                          order.order_status
                        )}`}
                      >
                        {formatStatus(order.order_status)}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`ordersStatus ordersStatus--${statusClass(
                          order.fulfilment_status
                        )}`}
                      >
                        {formatStatus(order.fulfilment_status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : isEmptyStore ? (
            <div className="ordersEmpty ordersEmpty--firstOrder">
              <div className="ordersEmptyContent">
                <span className="ordersEmptyEyebrow">
                  <Sparkles size={13} />
                  YOUR ORDER SPACE
                </span>

                <span className="ordersEmptyIcon">
                  <ShoppingBag size={28} strokeWidth={1.5} />
                </span>

                <h3>No orders yet</h3>

                <p>
                  Customer purchases will appear here when orders are
                  placed through your storefront. Once your first order
                  arrives, you can review its details and track its progress
                  right here.
                </p>

                <span className="ordersEmptyFootnote">
                  <span />
                  WAITING FOR YOUR FIRST PURCHASE
                </span>
              </div>
            </div>
          ) : (
            <div className="ordersEmpty ordersEmpty--filtered">
              <span className="ordersEmptyIcon">
                <ReceiptText size={27} strokeWidth={1.4} />
              </span>

              <h3>No matching orders</h3>

              <p>
                We couldn&apos;t find any orders matching your current
                search or filters. Try changing your selection.
              </p>

              {hasFilters && (
                <button
                  type="button"
                  className="ordersEmptyAction"
                  onClick={clearFilters}
                >
                  <RefreshCw size={14} />
                  Clear all filters
                </button>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
