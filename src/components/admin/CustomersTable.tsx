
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
  Users,
  UserPlus,
  Repeat2,
  Search,
  SlidersHorizontal,
  ArrowUpDown,
  RefreshCw,
  X,
  Mail,
  Phone,
  Sparkles,
  Check,
  ChevronDown,
} from "lucide-react";

export type CustomerSummary = {
  total_customers: number;
  new_customers: number;
  returning_customers: number;
};

export type CurrencySpend = {
  currency: string;
  amount: string | number;
};

export type AdminCustomer = {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  created_at: string | Date;
  total_orders: number;
  spend_by_currency: CurrencySpend[] | string | null;
};

type CustomersTableProps = {
  summary: CustomerSummary;
  customers: AdminCustomer[];
};

type FilterOption = {
  label: string;
  value: string;
};

const EMPTY_CUSTOMERS: AdminCustomer[] = [];

function formatDate(value: string | Date) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("en", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatMoney(amount: string | number, currency: string) {
  const value = Number(amount);

  if (!Number.isFinite(value)) return "—";

  return `${value.toLocaleString("en", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })} ${String(currency).trim().toUpperCase()}`;
}

function getCustomerName(customer: AdminCustomer) {
  const name = [
    customer.first_name,
    customer.last_name,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  return name || "Unnamed customer";
}

function getCurrencySpend(
  value: AdminCustomer["spend_by_currency"],
): CurrencySpend[] {
  if (Array.isArray(value)) return value;

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
}

/* =========================================
   CUSTOMER SUMMARY CARD
========================================= */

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

      <span className="ordersSummaryDescription">
        {description}
      </span>

      <span className="ordersSummaryAction">
        View customers <span aria-hidden="true">↗</span>
      </span>
    </button>
  );
}

/* =========================================
   PREMIUM FILTER DROPDOWN
========================================= */

function FilterDropdown({
  label,
  value,
  options,
  icon: Icon,
  onChange,
}: {
  label: string;
  value: string;
  options: FilterOption[];
  icon: LucideIcon;
  onChange: (value: string) => void;
}) {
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
          <strong>
            {selectedOption?.label ?? "Select an option"}
          </strong>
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

/* =========================================
   CUSTOMERS TABLE
========================================= */

export default function CustomersTable({
  summary,
  customers,
}: CustomersTableProps) {
  const [search, setSearch] = useState("");
  const [customerType, setCustomerType] = useState("all");
  const [sort, setSort] = useState("newest");

  const safeSummary: CustomerSummary = summary ?? {
    total_customers: 0,
    new_customers: 0,
    returning_customers: 0,
  };

  const safeCustomers = Array.isArray(customers)
    ? customers
    : EMPTY_CUSTOMERS;

  const filteredCustomers = useMemo(() => {
    const terms = search
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    const result = safeCustomers.filter((customer) => {
      const searchable = [
        getCustomerName(customer),
        customer.email,
        customer.phone,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch = terms.every((term) =>
        searchable.includes(term),
      );

      const matchesType =
        customerType === "all" ||
        (customerType === "new" && customer.total_orders <= 1) ||
        (customerType === "returning" && customer.total_orders > 1);

      return matchesSearch && matchesType;
    });

    return result.sort((a, b) => {
      if (sort === "oldest") {
        return (
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime()
        );
      }

      if (sort === "orders") {
        return Number(b.total_orders) - Number(a.total_orders);
      }

      return (
        new Date(b.created_at).getTime() -
        new Date(a.created_at).getTime()
      );
    });
  }, [safeCustomers, search, customerType, sort]);

  const hasFilters =
    search.trim() !== "" || customerType !== "all";

  function clearFilters() {
    setSearch("");
    setCustomerType("all");
    setSort("newest");
  }

  const customerTypeOptions: FilterOption[] = [
    { value: "all", label: "All customers" },
    { value: "new", label: "New customers" },
    { value: "returning", label: "Returning customers" },
  ];

  const sortOptions: FilterOption[] = [
    { value: "newest", label: "Newest first" },
    { value: "oldest", label: "Oldest first" },
    { value: "orders", label: "Most orders" },
  ];

  const isEmptyStore = safeCustomers.length === 0;

  return (
    <div className="ordersPage">
      <section className="ordersHeading">
        <div className="ordersHeadingContent">
          <span className="ordersEyebrow">
            COMMERCE MANAGEMENT
          </span>

          <h1>Customers</h1>

          <p>
            Understand your customer base, review purchase activity
            and keep track of customer relationships across AVELUNE.
          </p>
        </div>

        <div className="ordersTotalBadge">
          <Users size={17} strokeWidth={1.7} />

          <span className="ordersResultCount">
            {Number(safeSummary.total_customers || 0).toLocaleString("en")}
            {" "}TOTAL CUSTOMERS
          </span>
        </div>
      </section>

      <section className="ordersSummaryGrid">
        <SummaryCard
          label="Total customers"
          value={Number(safeSummary.total_customers || 0).toLocaleString("en")}
          description="All registered customers"
          icon={Users}
          tone="neutral"
          onClick={() => {
            setCustomerType("all");
            setSearch("");
          }}
          active={customerType === "all" && !search.trim()}
        />

        <SummaryCard
          label="New customers"
          value={Number(safeSummary.new_customers || 0).toLocaleString("en")}
          description="Registered in the last 30 days"
          icon={UserPlus}
          tone="pending"
          onClick={() => {
            setCustomerType("new");
            setSearch("");
          }}
          active={customerType === "new"}
        />

        <SummaryCard
          label="Returning customers"
          value={Number(safeSummary.returning_customers || 0).toLocaleString("en")}
          description="Customers with multiple orders"
          icon={Repeat2}
          tone="processing"
          onClick={() => {
            setCustomerType("returning");
            setSearch("");
          }}
          active={customerType === "returning"}
        />
      </section>

      <section className="ordersManagement">
        <div className="ordersSectionHeading">
          <div>
            <span className="ordersEyebrow">
              CUSTOMER MANAGEMENT
            </span>

            <h2>Customer directory</h2>

            <p>
              Search and review your registered customers and
              their purchase activity.
            </p>
          </div>

          <span className="ordersResultCount">
            {filteredCustomers.length.toLocaleString("en")} RESULTS
          </span>
        </div>

        <div className="ordersToolbar">
          <label className="ordersSearch admin-product-search">
            <Search size={17} strokeWidth={1.8} />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search name, email or phone..."
              aria-label="Search customers"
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
              label="Customer type"
              value={customerType}
              options={customerTypeOptions}
              icon={Users}
              onChange={setCustomerType}
            />

            <FilterDropdown
              label="Sort customers"
              value={sort}
              options={sortOptions}
              icon={ArrowUpDown}
              onChange={setSort}
            />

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
        </div>

        <div className="ordersTableMeta">
          <span>
            Showing <strong>{filteredCustomers.length}</strong> of{" "}
            <strong>{safeCustomers.length}</strong> customers
          </span>

          <span>
            <ArrowUpDown size={13} />
            {sort === "orders"
              ? "MOST ORDERS"
              : sort.toUpperCase()}
          </span>
        </div>

        <div className="ordersTableWrap">
          {filteredCustomers.length > 0 ? (
            <table className="ordersTable">
              <thead>
                <tr>
                  <th>CUSTOMER</th>
                  <th>CONTACT</th>
                  <th>DATE JOINED</th>
                  <th>ORDERS</th>
                  <th>TOTAL SPENT</th>
                  <th>CUSTOMER TYPE</th>
                </tr>
              </thead>

              <tbody>
                {filteredCustomers.map((customer) => {
                  const spend = getCurrencySpend(
                    customer.spend_by_currency,
                  );

                  const returning = Number(customer.total_orders) > 1;

                  return (
                    <tr key={customer.id}>
                      <td>
                        <div className="ordersCustomer">
                          <strong>{getCustomerName(customer)}</strong>
                          <span>
                            {customer.email || "No email recorded"}
                          </span>
                        </div>
                      </td>

                      <td>
                        <div className="ordersCustomer">
                          {customer.email && (
                            <span>
                              <Mail
                                size={12}
                                style={{
                                  display: "inline",
                                  marginRight: 5,
                                }}
                              />
                              {customer.email}
                            </span>
                          )}

                          {customer.phone ? (
                            <span>
                              <Phone
                                size={12}
                                style={{
                                  display: "inline",
                                  marginRight: 5,
                                }}
                              />
                              {customer.phone}
                            </span>
                          ) : (
                            <span>No phone recorded</span>
                          )}
                        </div>
                      </td>

                      <td>{formatDate(customer.created_at)}</td>

                      <td>
                        <strong>
                          {Number(customer.total_orders || 0)}
                        </strong>
                      </td>

                      <td>
                        <div className="ordersCustomer">
                          {spend.length > 0 ? (
                            spend.map((item) => (
                              <strong
                                className="ordersAmount"
                                key={item.currency}
                              >
                                {formatMoney(item.amount, item.currency)}
                              </strong>
                            ))
                          ) : (
                            <span>No paid purchases</span>
                          )}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`ordersStatus ordersStatus--${
                            returning ? "paid" : "pending"
                          }`}
                        >
                          {returning ? "Returning" : "New"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : isEmptyStore ? (
            <div className="ordersEmpty ordersEmpty--firstOrder">
              <div className="ordersEmptyDecoration ordersEmptyDecoration--one" />
              <div className="ordersEmptyDecoration ordersEmptyDecoration--two" />

              <div className="ordersEmptyContent">
                <span className="ordersEmptyEyebrow">
                  <Sparkles size={12} />
                  YOUR CUSTOMER SPACE
                </span>

                <span className="ordersEmptyIcon">
                  <Users size={29} strokeWidth={1.45} />
                </span>

                <h3>No customers yet</h3>

                <p>
                  Registered customers will appear here as people
                  create accounts and place purchases through your
                  AVELUNE storefront.
                </p>

                <span className="ordersEmptyFootnote">
                  <span />
                  WAITING FOR YOUR FIRST CUSTOMER
                </span>
              </div>
            </div>
          ) : (
            <div className="ordersEmpty ordersEmpty--filtered">
              <span className="ordersEmptyIcon">
                <Users size={27} strokeWidth={1.4} />
              </span>

              <h3>No matching customers</h3>

              <p>
                We couldn&apos;t find customers matching your search
                or selected filters. Try changing your selection.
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
