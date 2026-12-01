
"use client";

import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";

import {
  Search,
  Package,
  ArrowDownLeft,
  ArrowUpRight,
  RefreshCw,
  Clock3,
  Minus,
  Info,
  Plus,
  X,
  Boxes,
  AlertTriangle,
  CheckCircle2,
  LoaderCircle,
  RotateCcw,
  Activity,
  CalendarDays,
  Archive,
  ChevronDown,
  Check,
  type LucideIcon,
} from "lucide-react";

import { adjustInventory } from "@/app/admin/inventory/actions";
import { getInventoryMovements } from "@/app/admin/inventory/movements";

export type InventoryRow = {
  id: string;
  product_name: string;
  product_sku: string;
  sku: string;
  size: string | null;
  color: string | null;
  is_tracked: boolean;
  quantity_on_hand: number;
  quantity_reserved: number;
  quantity_available: number;
  reorder_threshold: number;
  stock_status: "healthy" | "low" | "out" | "untracked" | "setup";
  updated_at: string | null;
};

export type InventoryMovement = {
  id: string;
  movement_type: string;
  quantity_on_hand_delta: number;
  quantity_reserved_delta: number;
  quantity_on_hand_before: number;
  quantity_on_hand_after: number;
  quantity_reserved_before: number;
  quantity_reserved_after: number;
  reference: string | null;
  notes: string | null;
  created_at: string;
  product_name: string;
  sku: string;
  size: string | null;
  color: string | null;
};

type MovementTotals = {
  restocked: number;
  returned: number;
  damaged: number;
  adjustments: number;
};

export type InventoryMovementSummary = {
  month: MovementTotals;
  all: MovementTotals;
};

type InventoryTableProps = {
  inventory: InventoryRow[];
  movements: InventoryMovement[];
  movementSummary: InventoryMovementSummary;
  totalVariants: number;
  totalOnHand: number;
  totalReserved: number;
  lowStock: number;
  untracked: number;
  needsSetup: number;
  outOfStock: number;
  initialStockFilter?: "all" | "low";
  selectedMovement?: InventoryMovement | null;
};

type StockFilter = "all" | "low" | "out" | "untracked";
type StockFocus = "tracked" | "reserved" | "low" | "untracked" | null;
type MovementType = "restock" | "adjustment" | "damage" | "return";
type MovementPeriod = "month" | "all";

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
  disabled?: boolean;
};

const filters: { label: string; value: StockFilter }[] = [
  { label: "All stock", value: "all" },
  { label: "Low stock", value: "low" },
  { label: "Out of stock", value: "out" },
  { label: "Untracked", value: "untracked" },
];

const movementOptions: {
  label: string;
  value: MovementType;
  description: string;
}[] = [
  {
    label: "Restock",
    value: "restock",
    description: "Record newly received stock.",
  },
  {
    label: "Adjustment",
    value: "adjustment",
    description: "Correct an existing stock count.",
  },
  {
    label: "Damage",
    value: "damage",
    description: "Remove damaged or unsellable units.",
  },
  {
    label: "Return",
    value: "return",
    description: "Record units returned to inventory.",
  },
];

const movementCardDetails: {
  label: string;
  value: MovementType;
  description: string;
  icon: LucideIcon;
  totalKey: keyof MovementTotals;
}[] = [
  {
    label: "Restocked",
    value: "restock",
    description: "Units added through restocking",
    icon: Package,
    totalKey: "restocked",
  },
  {
    label: "Returned",
    value: "return",
    description: "Units returned to inventory",
    icon: RotateCcw,
    totalKey: "returned",
  },
  {
    label: "Damaged",
    value: "damage",
    description: "Units removed due to damage",
    icon: AlertTriangle,
    totalKey: "damaged",
  },
  {
    label: "Adjustments",
    value: "adjustment",
    description: "Total units changed through adjustments",
    icon: Activity,
    totalKey: "adjustments",
  },
];

function FilterDropdown({
  label,
  value,
  options,
  icon: Icon,
  onChange,
  disabled = false,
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
      className={`admin-filter-dropdown${isOpen ? " is-open" : ""}${disabled ? " is-disabled" : ""}`}
      ref={dropdownRef}
    >
      <button
        type="button"
        className="admin-filter-trigger"
        onClick={() => setIsOpen((current) => !current)}
        disabled={disabled}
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

      {isOpen && !disabled && (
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
                  className={`admin-filter-option${selected ? " is-selected" : ""}`}
                  onClick={() => handleSelect(option.value)}
                  role="option"
                  aria-selected={selected}
                >
                  <span className="admin-filter-option-label">
                    {option.label}
                  </span>

                  <span className="admin-filter-option-check">
                    {selected && <Check size={14} strokeWidth={2} />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="admin-filter-menu-footer">
            <span>AVELUNE</span>
            <span>
              {options.length} {options.length === 1 ? "OPTION" : "OPTIONS"}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function formatVariant(row: {
  size: string | null;
  color: string | null;
}) {
  const parts = [row.color, row.size].filter(Boolean);
  return parts.length ? parts.join(" / ") : "Standard variant";
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function isCurrentLagosMonth(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return false;

  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
  });

  const selectedParts = formatter.formatToParts(date);
  const currentParts = formatter.formatToParts(new Date());

  const getMonthKey = (parts: Intl.DateTimeFormatPart[]) => {
    const year = parts.find((part) => part.type === "year")?.value;
    const month = parts.find((part) => part.type === "month")?.value;

    return `${year}-${month}`;
  };

  return getMonthKey(selectedParts) === getMonthKey(currentParts);
}

function movementLabel(type: string) {
  return type
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function movementIcon(type: string) {
  const value = type.toLowerCase();

  if (
    value.includes("receive") ||
    value.includes("restock") ||
    value.includes("addition") ||
    value.includes("return")
  ) {
    return ArrowDownLeft;
  }

  if (
    value.includes("reserve") ||
    value.includes("sale") ||
    value.includes("remove") ||
    value.includes("deduct") ||
    value.includes("damage")
  ) {
    return ArrowUpRight;
  }

  return RefreshCw;
}

function formatDelta(value: number) {
  if (value > 0) return `+${value}`;
  return String(value);
}

function InventoryInfo({
  label,
  explanation,
}: {
  label: string;
  explanation: string;
}) {
  return (
    <span className="admin-inventory-th-label">
      {label}
      <span
        className="admin-inventory-info"
        tabIndex={0}
        role="note"
        aria-label={`${label}: ${explanation}`}
        title={explanation}
      >
        <Info size={13} aria-hidden="true" />
      </span>
    </span>
  );
}

export default function InventoryTable({
  inventory,
  movements,
  movementSummary,
  totalVariants,
  totalOnHand,
  totalReserved,
  lowStock,
  untracked,
  needsSetup,
  outOfStock,
  initialStockFilter = "all",
  selectedMovement = null,
}: InventoryTableProps) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StockFilter>(initialStockFilter);
  const [stockFocus, setStockFocus] = useState<StockFocus>(null);

  const [movementPeriod, setMovementPeriod] =
    useState<MovementPeriod>("month");

  const [activeMovement, setActiveMovement] =
    useState<string | null>(null);

  const [filteredMovements, setFilteredMovements] =
    useState<InventoryMovement[]>([]);

  const [isLoadingMovements, setIsLoadingMovements] = useState(false);
  const [movementLoadError, setMovementLoadError] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const [movementType, setMovementType] =
    useState<MovementType>("restock");
  const [direction, setDirection] =
    useState<"increase" | "decrease">("increase");

  const [quantity, setQuantity] = useState("1");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");

  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  } | null>(null);

  const [isPending, startTransition] = useTransition();

  const tableScrollRef = useRef<HTMLDivElement>(null);
  const topScrollRef = useRef<HTMLDivElement>(null);
  const stockSectionRef = useRef<HTMLElement>(null);
  const movementSectionRef = useRef<HTMLElement>(null);

  const [topScrollWidth, setTopScrollWidth] = useState(0);
  const [hasHorizontalOverflow, setHasHorizontalOverflow] =
    useState(false);

  const manageableInventory = useMemo(
    () => inventory.filter((item) => item.is_tracked),
    [inventory]
  );

  const selectedVariant = manageableInventory.find(
    (item) => item.id === selectedVariantId
  );

  const currentMovementSummary =
    movementPeriod === "month"
      ? movementSummary.month
      : movementSummary.all;

  const availableMovementOptions =
    selectedVariant?.stock_status === "setup"
      ? movementOptions.filter((option) => option.value === "restock")
      : movementOptions;

  // Keep the URL-selected stock filter applied when navigating from Overview.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setFilter(initialStockFilter);
      setStockFocus(null);
    });

    return () => cancelAnimationFrame(frame);
  }, [initialStockFilter]);

  // Automatically activate the exact movement type selected from Overview.
  useEffect(() => {
    if (!selectedMovement) return;

    const frame = requestAnimationFrame(() => {
      setActiveMovement(selectedMovement.movement_type);

      setMovementPeriod(
        isCurrentLagosMonth(selectedMovement.created_at)
          ? "month"
          : "all"
      );
    });

    return () => cancelAnimationFrame(frame);
  }, [selectedMovement]);

  // Scroll to Stock History when arriving with a selected movement.
  useEffect(() => {
    if (!selectedMovement) return;

    const frame = requestAnimationFrame(() => {
      movementSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });

    return () => cancelAnimationFrame(frame);
  }, [selectedMovement]);

  // Keep the top scrollbar synchronized with the inventory table.
  useEffect(() => {
    const tableContainer = tableScrollRef.current;
    const topContainer = topScrollRef.current;

    if (!tableContainer || !topContainer) return;

    const table = tableContainer.querySelector("table");
    if (!table) return;

    let syncing = false;

    const updateDimensions = () => {
      const width = table.scrollWidth;
      const hasOverflow =
        tableContainer.scrollWidth > tableContainer.clientWidth + 1;

      setTopScrollWidth((current) =>
        current === width ? current : width
      );

      setHasHorizontalOverflow((current) =>
        current === hasOverflow ? current : hasOverflow
      );
    };

    const syncFromTop = () => {
      if (syncing) return;
      syncing = true;
      tableContainer.scrollLeft = topContainer.scrollLeft;
      syncing = false;
    };

    const syncFromTable = () => {
      if (syncing) return;
      syncing = true;
      topContainer.scrollLeft = tableContainer.scrollLeft;
      syncing = false;
    };

    const resizeObserver = new ResizeObserver(updateDimensions);
    resizeObserver.observe(tableContainer);
    resizeObserver.observe(table);

    topContainer.addEventListener("scroll", syncFromTop, {
      passive: true,
    });

    tableContainer.addEventListener("scroll", syncFromTable, {
      passive: true,
    });

    updateDimensions();

    return () => {
      resizeObserver.disconnect();
      topContainer.removeEventListener("scroll", syncFromTop);
      tableContainer.removeEventListener("scroll", syncFromTable);
    };
  }, []);

  // Load all records matching the active movement type and period.
  useEffect(() => {
    if (!activeMovement) return;

    let cancelled = false;

    async function loadMovements() {
      setIsLoadingMovements(true);
      setMovementLoadError("");

      try {
        const result = await getInventoryMovements(
          activeMovement!,
          movementPeriod
        );

        if (!cancelled) {
          const loadedMovements = result as InventoryMovement[];

          // Ensure the exact Overview transaction appears in the normal list.
          const matchingSelectedMovement =
            selectedMovement?.movement_type === activeMovement
              ? selectedMovement
              : null;

          const combinedMovements = matchingSelectedMovement
            ? [
                ...loadedMovements.filter(
                  (movement) =>
                    movement.id !== matchingSelectedMovement.id
                ),
                matchingSelectedMovement,
              ]
            : loadedMovements;

          combinedMovements.sort((a, b) => {
            return (
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime()
            );
          });

          setFilteredMovements(combinedMovements);
        }
      } catch {
        if (!cancelled) {
          setMovementLoadError(
            "Unable to load the matching movement history. Please try again."
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoadingMovements(false);
        }
      }
    }

    loadMovements();

    return () => {
      cancelled = true;
    };
  }, [activeMovement, movementPeriod, selectedMovement]);

  const filteredInventory = useMemo(() => {
    const query = search.trim().toLowerCase();

    return inventory.filter((item) => {
      let matchesCard = true;

      if (stockFocus === "tracked") {
        matchesCard = item.is_tracked;
      } else if (stockFocus === "reserved") {
        matchesCard = item.is_tracked && item.quantity_reserved > 0;
      } else if (stockFocus === "low") {
        matchesCard = item.stock_status === "low";
      } else if (stockFocus === "untracked") {
        matchesCard = item.stock_status === "untracked";
      }

      const matchesFilter =
        filter === "all" || item.stock_status === filter;

      const searchable = [
        item.product_name,
        item.product_sku,
        item.sku,
        item.color,
        item.size,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        matchesCard &&
        matchesFilter &&
        (!query || searchable.includes(query))
      );
    });
  }, [inventory, search, filter, stockFocus]);

  const counts = useMemo(
    () => ({
      all: inventory.length,
      low: inventory.filter((item) => item.stock_status === "low").length,
      out: inventory.filter((item) => item.stock_status === "out").length,
      untracked: inventory.filter(
        (item) => item.stock_status === "untracked"
      ).length,
    }),
    [inventory]
  );

  function scrollToStock() {
    requestAnimationFrame(() => {
      stockSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function scrollToMovements() {
    requestAnimationFrame(() => {
      movementSectionRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function handleStockCardClick(value: Exclude<StockFocus, null>) {
    setStockFocus((current) => (current === value ? null : value));
    setFilter("all");
    scrollToStock();
  }

  function handleMovementCardClick(value: MovementType) {
    setActiveMovement((current) =>
      current === value ? null : value
    );
    scrollToMovements();
  }

  function clearMovementSelection() {
    setActiveMovement(null);
    setFilteredMovements([]);
    setMovementLoadError("");
  }

  function openAdjustment(item?: InventoryRow) {
    const target = item?.is_tracked
      ? item
      : manageableInventory[0];

    if (!target) return;

    setSelectedVariantId(target.id);
    setMovementType("restock");
    setDirection("increase");
    setQuantity("1");
    setReference("");
    setNotes("");
    setFeedback(null);
    setIsModalOpen(true);
  }

  function closeAdjustment() {
    if (isPending) return;
    setIsModalOpen(false);
    setFeedback(null);
  }

  function handleVariantChange(value: string) {
    setSelectedVariantId(value);
    setMovementType("restock");
    setDirection("increase");
  }

  function handleMovementTypeChange(value: MovementType) {
    setMovementType(value);
    setDirection(value === "damage" ? "decrease" : "increase");
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedVariant?.is_tracked) {
      setFeedback({
        success: false,
        message: "Select a tracked product variant before adjusting stock.",
      });
      return;
    }

    const formData = new FormData(event.currentTarget);

    formData.set("variantId", selectedVariantId);
    formData.set("movementType", movementType);
    formData.set("direction", direction);
    formData.set("quantity", quantity);
    formData.set("reference", reference);
    formData.set("notes", notes);

    setFeedback(null);

    startTransition(async () => {
      const result = await adjustInventory(formData);

      setFeedback({
        success: result.success,
        message: result.message,
      });

      if (result.success) {
        setIsModalOpen(false);
        router.refresh();
      }
    });
  }

  const stockCards = [
    {
      label: "Units on hand",
      value: totalOnHand,
      detail: "Total physical units recorded across tracked variants",
      icon: Package,
      className: "stock",
      focus: "tracked" as const,
    },
    {
      label: "Reserved units",
      value: totalReserved,
      detail: "Units set aside for unfulfilled customer orders",
      icon: Archive,
      className: "reserved",
      focus: "reserved" as const,
    },
    {
      label: "Low stock",
      value: lowStock,
      detail: "Variants at or below their restock threshold",
      icon: AlertTriangle,
      className: "warning",
      focus: "low" as const,
    },
    {
      label: "Untracked variants",
      value: untracked,
      detail: "Active variants intentionally excluded from stock tracking",
      icon: Boxes,
      className: "untracked",
      focus: "untracked" as const,
    },
  ];

  const displayedMovements = activeMovement
    ? filteredMovements
    : movements;

  return (
    <div className="admin-inventory-workspace">
      {/* STOCK SUMMARY CARDS */}

      <section
        className="admin-inventory-stats"
        aria-label="Inventory summary"
      >
        {stockCards.map((stat) => {
          const Icon = stat.icon;
          const selected = stockFocus === stat.focus;

          return (
            <button
              type="button"
              key={stat.label}
              className={`admin-inventory-stat ${stat.className} admin-inventory-clickable-stat${selected ? " is-selected" : ""}`}
              onClick={() => handleStockCardClick(stat.focus)}
              aria-pressed={selected}
              aria-label={`${stat.label}: ${stat.value}. Click to view matching variants.`}
            >
              <span className="admin-inventory-stat-top">
                <span>{stat.label}</span>
                <span className="admin-inventory-stat-icon">
                  <Icon size={17} strokeWidth={1.7} />
                </span>
              </span>

              <strong>{stat.value.toLocaleString()}</strong>
              <small>{stat.detail}</small>
            </button>
          );
        })}
      </section>

      {/* MOVEMENT OVERVIEW */}

      <section className="admin-inventory-panel admin-inventory-movement-overview">
        <div className="admin-inventory-panel-heading admin-inventory-movement-overview-heading">
          <div>
            <div className="admin-inventory-panel-kicker">
              INVENTORY ACTIVITY
            </div>

            <h2>Movement overview</h2>

            <p>
              Units added, returned, damaged or adjusted during the selected
              period.
            </p>
          </div>

          <div
            className="admin-inventory-period-switch"
            role="group"
            aria-label="Movement summary period"
          >
            <button
              type="button"
              className={movementPeriod === "month" ? "is-active" : ""}
              onClick={() => setMovementPeriod("month")}
              aria-pressed={movementPeriod === "month"}
            >
              <CalendarDays size={13} />
              This month
            </button>

            <button
              type="button"
              className={movementPeriod === "all" ? "is-active" : ""}
              onClick={() => setMovementPeriod("all")}
              aria-pressed={movementPeriod === "all"}
            >
              All time
            </button>
          </div>
        </div>

        <div className="admin-inventory-movement-overview-grid">
          {movementCardDetails.map((card) => {
            const Icon = card.icon;
            const selected = activeMovement === card.value;

            return (
              <button
                type="button"
                key={card.value}
                className={`admin-inventory-stat admin-inventory-clickable-stat${selected ? " is-selected" : ""}`}
                onClick={() => handleMovementCardClick(card.value)}
                aria-pressed={selected}
                aria-label={`${card.label}: ${currentMovementSummary[card.totalKey]}. Click to view matching movements.`}
              >
                <span className="admin-inventory-stat-top">
                  <span>{card.label}</span>
                  <span className="admin-inventory-stat-icon">
                    <Icon size={17} strokeWidth={1.7} />
                  </span>
                </span>

                <strong>
                  {currentMovementSummary[card.totalKey].toLocaleString()}
                </strong>

                <small>{card.description}</small>
              </button>
            );
          })}
        </div>
      </section>

      {/* PRODUCT STOCK */}

      <section
        ref={stockSectionRef}
        className="admin-inventory-panel"
        id="inventory-product-stock"
      >
        <div className="admin-inventory-panel-heading">
          <div>
            <div className="admin-inventory-panel-kicker">
              STOCK CONTROL
            </div>

            <h2>Product stock</h2>

            <p>
              {totalVariants.toLocaleString()} tracked variants
              {needsSetup > 0
                ? ` · ${needsSetup.toLocaleString()} need setup`
                : ""}
              {outOfStock > 0
                ? ` · ${outOfStock.toLocaleString()} currently out of stock`
                : ""}
            </p>
          </div>

          <div className="admin-inventory-heading-actions">
            <span className="admin-inventory-record-count">
              {filteredInventory.length} RECORDS
            </span>

            <button
              type="button"
              className="admin-inventory-adjust-button admin-inventory-approved-primary"
              onClick={() => openAdjustment()}
              disabled={manageableInventory.length === 0}
            >
              <Plus size={16} />
              Adjust stock
            </button>
          </div>
        </div>

        {stockFocus && (
          <div className="admin-inventory-selection-bar">
            <span>
              Showing{" "}
              {stockFocus === "tracked"
                ? "tracked variants"
                : stockFocus === "reserved"
                  ? "variants with reserved units"
                  : stockFocus === "low"
                    ? "low-stock variants"
                    : "untracked variants"}
            </span>

            <button
              type="button"
              onClick={() => setStockFocus(null)}
            >
              Clear selection <X size={13} />
            </button>
          </div>
        )}

        <div className="admin-inventory-toolbar">
          <label className="admin-inventory-search">
            <Search size={17} strokeWidth={1.8} />

            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search product, SKU, colour or size..."
              aria-label="Search inventory"
            />

            {search && (
              <button
                type="button"
                className="admin-inventory-search-clear"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <Minus size={14} />
              </button>
            )}
          </label>
        </div>

        <div
          className="admin-inventory-filters"
          aria-label="Filter inventory"
        >
          {filters.map((item) => (
            <button
              type="button"
              key={item.value}
              className={
                filter === item.value
                  ? "admin-inventory-filter is-active"
                  : "admin-inventory-filter"
              }
              onClick={() => {
                setFilter(item.value);
                setStockFocus(null);
              }}
              aria-pressed={filter === item.value}
            >
              {item.label}
              <span>{counts[item.value]}</span>
            </button>
          ))}
        </div>

        {hasHorizontalOverflow && (
          <div
            ref={topScrollRef}
            className="admin-inventory-top-scroll"
            aria-label="Scroll inventory table horizontally"
            role="region"
            tabIndex={0}
          >
            <div
              className="admin-inventory-top-scroll-inner"
              style={{ width: `${topScrollWidth}px` }}
            />
          </div>
        )}

        <div
          ref={tableScrollRef}
          className="admin-inventory-table-scroll"
        >
          <table className="admin-inventory-table admin-table-premium">
            <thead>
              <tr>
                <th className="inventory-number-column">#</th>
                <th>PRODUCT</th>
                <th>SKU</th>
                <th>VARIANT</th>

                <th>
                  <InventoryInfo
                    label="ON HAND"
                    explanation="Total number of physical units recorded for this variant."
                  />
                </th>

                <th>
                  <InventoryInfo
                    label="RESERVED"
                    explanation="Units allocated to customer orders that have not yet been fulfilled."
                  />
                </th>

                <th>
                  <InventoryInfo
                    label="AVAILABLE"
                    explanation="Units remaining for new orders. Calculated as on hand minus reserved."
                  />
                </th>

                <th>
                  <InventoryInfo
                    label="REORDER AT"
                    explanation="The stock threshold at which this variant is flagged for replenishment."
                  />
                </th>

                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>

            <tbody>
              {filteredInventory.map((item, index) => (
                <tr key={item.id} className="inventory-premium-row">
                  <td
                    data-label="#"
                    className="inventory-cell-center inventory-row-number"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </td>

                  <td data-label="Product" className="inventory-cell-center">
                    <div className="admin-inventory-product inventory-product-centered">
                      <strong>{item.product_name}</strong>
                      <small>{item.product_sku}</small>
                    </div>
                  </td>

                  <td data-label="SKU" className="inventory-cell-center">
                    <span className="admin-inventory-sku">{item.sku}</span>
                  </td>

                  <td data-label="Variant" className="inventory-cell-center">
                    <span className="admin-inventory-variant">
                      {formatVariant(item)}
                    </span>
                  </td>

                  <td data-label="On hand" className="inventory-cell-center">
                    <strong className="admin-inventory-number">
                      {item.quantity_on_hand}
                    </strong>
                  </td>

                  <td data-label="Reserved" className="inventory-cell-center">
                    <span className="admin-inventory-muted-number">
                      {item.quantity_reserved}
                    </span>
                  </td>

                  <td data-label="Available" className="inventory-cell-center">
                    <strong className="admin-inventory-number">
                      {item.quantity_available}
                    </strong>
                  </td>

                  <td data-label="Reorder at" className="inventory-cell-center">
                    <span className="admin-inventory-muted-number">
                      {item.is_tracked ? item.reorder_threshold : "—"}
                    </span>
                  </td>

                  <td data-label="Status" className="inventory-cell-center">
                    <span
                      className={`admin-inventory-status is-${item.stock_status}`}
                    >
                      <span />

                      {item.stock_status === "healthy"
                        ? "In stock"
                        : item.stock_status === "low"
                          ? "Low stock"
                          : item.stock_status === "out"
                            ? "Out of stock"
                            : item.stock_status === "setup"
                              ? "Needs setup"
                              : "Untracked"}
                    </span>
                  </td>

                  <td data-label="Action" className="inventory-cell-center">
                    <button
                      type="button"
                      className="admin-inventory-row-action"
                      onClick={() => openAdjustment(item)}
                      disabled={!item.is_tracked}
                      title={
                        item.is_tracked
                          ? "Manage stock"
                          : "This variant is not tracked"
                      }
                    >
                      Manage
                    </button>
                  </td>
                </tr>
              ))}

              {filteredInventory.length === 0 && (
                <tr>
                  <td colSpan={10} className="admin-inventory-empty-cell">
                    <div className="admin-inventory-empty">
                      <span>
                        <Package size={21} strokeWidth={1.6} />
                      </span>

                      <strong>No inventory records found</strong>

                      <p>
                        Try another search term or select a different
                        stock filter.
                      </p>

                      {(search || filter !== "all" || stockFocus) && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearch("");
                            setFilter("all");
                            setStockFocus(null);
                          }}
                        >
                          Clear filters
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="admin-inventory-table-footer">
          <span>
            Showing {filteredInventory.length} of {inventory.length} variants
          </span>

          <span>STOCK DATA FROM AVELUNE DATABASE</span>
        </div>
      </section>

      {/* MOVEMENT HISTORY */}

      <section
        ref={movementSectionRef}
        className="admin-inventory-panel admin-inventory-movements"
        id="inventory-movement-history"
      >
        <div className="admin-inventory-panel-heading">
          <div>
            <div className="admin-inventory-panel-kicker">
              STOCK HISTORY
            </div>

            <h2>
              {activeMovement
                ? `${movementLabel(activeMovement)} movements`
                : "Recent movements"}
            </h2>

            <p>
              {activeMovement
                ? `Matching ${movementLabel(activeMovement).toLowerCase()} activity for ${movementPeriod === "month" ? "this month" : "all time"}.`
                : "Latest recorded inventory activity."}
            </p>
          </div>

          {activeMovement ? (
            <button
              type="button"
              className="admin-inventory-clear-movement"
              onClick={clearMovementSelection}
            >
              <X size={14} />
              Clear filter
            </button>
          ) : (
            <span className="admin-inventory-record-count">
              LAST 8 ENTRIES
            </span>
          )}
        </div>

        {isLoadingMovements ? (
          <div className="admin-inventory-empty admin-inventory-movement-empty">
            <LoaderCircle size={21} className="is-spinning" />
            <strong>Loading movement history</strong>
            <p>Retrieving matching inventory records...</p>
          </div>
        ) : movementLoadError ? (
          <div className="admin-inventory-empty admin-inventory-movement-empty">
            <span>
              <AlertTriangle size={21} />
            </span>

            <strong>Could not load movements</strong>
            <p>{movementLoadError}</p>

            <button
              type="button"
              onClick={() => {
                const current = activeMovement;
                setActiveMovement(null);

                requestAnimationFrame(() => {
                  setActiveMovement(current);
                });
              }}
            >
              Try again
            </button>
          </div>
        ) : displayedMovements.length > 0 ? (
          <>
            {activeMovement && (
              <div className="admin-inventory-filtered-movement-count">
                {displayedMovements.length.toLocaleString()} matching movement
                {displayedMovements.length === 1 ? "" : "s"}
              </div>
            )}

            <div className="admin-inventory-movement-list">
              {displayedMovements.map((movement) => {
                const Icon = movementIcon(movement.movement_type);
                const isSelected =
                  movement.id === selectedMovement?.id;

                return (
                  <article
                    className={`admin-inventory-movement inventory-movement-premium${
                      isSelected ? " is-selected-activity" : ""
                    }`}
                    key={movement.id}
                    aria-current={isSelected ? "true" : undefined}
                  >
                    <span className="admin-inventory-movement-icon">
                      <Icon size={17} strokeWidth={1.7} />
                    </span>

                    <div className="admin-inventory-movement-main">
                      <div className="admin-inventory-movement-title">
                        <strong>
                          {movementLabel(movement.movement_type)}
                          {isSelected ? " · Selected activity" : ""}
                        </strong>

                        <span>{movement.product_name}</span>
                      </div>

                      <div className="admin-inventory-movement-detail">
                        <span>{movement.sku}</span>
                        <span>{formatVariant(movement)}</span>

                        {movement.reference && (
                          <span>Ref: {movement.reference}</span>
                        )}
                      </div>

                      {movement.notes && (
                        <p className="admin-inventory-movement-notes">
                          {movement.notes}
                        </p>
                      )}

                      <div className="admin-inventory-movement-time">
                        <Clock3 size={12} />
                        {formatDate(movement.created_at)}
                      </div>

                      {/* EXACT SELECTED TRANSACTION DETAILS */}

                      {isSelected && (
                        <div className="admin-inventory-selected-movement">
                          <div className="admin-inventory-selected-movement-grid">
                            <div>
                              <span>BEFORE</span>
                              <strong>
                                {movement.quantity_on_hand_before}
                              </strong>
                            </div>

                            <div>
                              <span>CHANGE</span>
                              <strong
                                className={
                                  movement.quantity_on_hand_delta > 0
                                    ? "is-positive"
                                    : movement.quantity_on_hand_delta < 0
                                      ? "is-negative"
                                      : ""
                                }
                              >
                                {formatDelta(
                                  movement.quantity_on_hand_delta
                                )}
                              </strong>
                            </div>

                            <div>
                              <span>AFTER</span>
                              <strong>
                                {movement.quantity_on_hand_after}
                              </strong>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="admin-inventory-movement-quantity">
                      <strong
                        className={
                          movement.quantity_on_hand_delta > 0
                            ? "is-positive"
                            : movement.quantity_on_hand_delta < 0
                              ? "is-negative"
                              : ""
                        }
                      >
                        {movement.quantity_on_hand_delta > 0 ? "+" : ""}
                        {movement.quantity_on_hand_delta}
                      </strong>

                      <small>
                        {movement.quantity_on_hand_before}
                        {" → "}
                        {movement.quantity_on_hand_after}
                      </small>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <div className="admin-inventory-empty admin-inventory-movement-empty">
            <span>
              <Clock3 size={21} strokeWidth={1.6} />
            </span>

            <strong>
              {activeMovement
                ? "No matching movements found"
                : "No stock movements yet"}
            </strong>

            <p>
              {activeMovement
                ? "There are no records for this movement type and selected period."
                : "Recorded inventory changes will appear here."}
            </p>
          </div>
        )}
      </section>

      {/* ADJUST STOCK MODAL */}

      {isModalOpen && (
        <div
          className="collection-modal-backdrop admin-inventory-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closeAdjustment();
            }
          }}
        >
          <section
            className="collection-modal admin-inventory-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inventory-modal-title"
            aria-describedby="inventory-modal-description"
          >
            <div className="collection-modal-header">
              <div>
                <span className="collections-eyebrow">
                  INVENTORY MANAGEMENT
                </span>

                <h2 id="inventory-modal-title">Adjust stock</h2>

                <p id="inventory-modal-description">
                  Record a stock movement for a specific product variant.
                </p>
              </div>

              <button
                type="button"
                className="collection-modal-close"
                onClick={closeAdjustment}
                disabled={isPending}
                aria-label="Close adjustment form"
              >
                <X size={17} />
              </button>
            </div>

            <form
              className="collection-form admin-inventory-adjust-form"
              onSubmit={handleSubmit}
            >
              <div className="collection-form-field admin-inventory-form-field">
                <label htmlFor="inventory-variant">
                  Product variant
                </label>

                <FilterDropdown
                  label="Product variant"
                  value={selectedVariantId}
                  options={manageableInventory.map((item) => ({
                    value: item.id,
                    label: `${item.product_name} — ${formatVariant(item)} (${item.sku})${
                      item.stock_status === "setup" ? " — Needs setup" : ""
                    }`,
                  }))}
                  icon={Package}
                  onChange={handleVariantChange}
                  disabled={isPending}
                />

                {selectedVariant && (
                  <div className="admin-inventory-current-stock">
                    <div className="admin-inventory-current-stock-heading">
                      <span>
                        <Boxes size={15} />
                        Current stock
                      </span>

                      <strong>
                        {selectedVariant.stock_status === "setup"
                          ? "Not initialized"
                          : `${selectedVariant.quantity_on_hand} on hand`}
                      </strong>
                    </div>

                    <div className="admin-inventory-current-stock-detail">
                      <span>
                        {selectedVariant.quantity_reserved} reserved
                      </span>

                      <span>
                        {selectedVariant.quantity_available} available
                      </span>
                    </div>

                    {selectedVariant.stock_status === "setup" && (
                      <small className="admin-inventory-setup-hint">
                        Record the first restock to initialize inventory
                        tracking for this variant.
                      </small>
                    )}
                  </div>
                )}
              </div>

              <div className="collection-form-field admin-inventory-form-field">
                <label htmlFor="inventory-movement-type">
                  Movement type
                </label>

                <FilterDropdown
                  label="Movement type"
                  value={movementType}
                  options={availableMovementOptions.map((option) => ({
                    value: option.value,
                    label: option.label,
                  }))}
                  icon={Activity}
                  onChange={(value) =>
                    handleMovementTypeChange(value as MovementType)
                  }
                  disabled={isPending}
                />

                <small>
                  {
                    movementOptions.find(
                      (option) => option.value === movementType
                    )?.description
                  }
                </small>
              </div>

              {movementType === "adjustment" && (
                <div className="collection-form-field admin-inventory-form-field">
                  <label>Adjustment direction</label>

                  <div className="admin-inventory-direction-options">
                    <button
                      type="button"
                      className={
                        direction === "increase" ? "is-active" : ""
                      }
                      onClick={() => setDirection("increase")}
                      disabled={isPending}
                    >
                      <Plus size={15} />
                      Increase
                    </button>

                    <button
                      type="button"
                      className={
                        direction === "decrease" ? "is-active" : ""
                      }
                      onClick={() => setDirection("decrease")}
                      disabled={isPending}
                    >
                      <Minus size={15} />
                      Decrease
                    </button>
                  </div>
                </div>
              )}

              <div className="collection-form-field admin-inventory-form-field">
                <label htmlFor="inventory-quantity">Quantity</label>

                <input
                  id="inventory-quantity"
                  type="number"
                  min="1"
                  step="1"
                  required
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  disabled={isPending}
                />

                {movementType === "damage" && (
                  <small>
                    Damaged units will be deducted from physical stock.
                  </small>
                )}
              </div>

              <div className="collection-form-field admin-inventory-form-field">
                <label htmlFor="inventory-reference">
                  Reference <span>(optional)</span>
                </label>

                <input
                  id="inventory-reference"
                  type="text"
                  maxLength={120}
                  value={reference}
                  onChange={(event) => setReference(event.target.value)}
                  placeholder="e.g. PO-001 or stocktake reference"
                  disabled={isPending}
                />
              </div>

              <div className="collection-form-field admin-inventory-form-field">
                <label htmlFor="inventory-notes">
                  Notes <span>(optional)</span>
                </label>

                <textarea
                  id="inventory-notes"
                  rows={3}
                  maxLength={500}
                  value={notes}
                  onChange={(event) => setNotes(event.target.value)}
                  placeholder="Add a reason or additional details..."
                  disabled={isPending}
                />
              </div>

              <div className="admin-inventory-adjust-warning">
                <AlertTriangle size={16} />

                <span>
                  Reserved stock will remain unchanged. A deduction cannot
                  reduce physical stock below the reserved quantity.
                </span>
              </div>

              {feedback && !feedback.success && (
                <div className="collection-form-error" role="alert">
                  {feedback.message}
                </div>
              )}

              <div className="collection-form-footer admin-inventory-modal-footer">
                <button
                  type="button"
                  className="collections-secondary-button"
                  onClick={closeAdjustment}
                  disabled={isPending}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="collections-primary-button admin-inventory-approved-primary"
                  disabled={
                    isPending ||
                    !selectedVariantId ||
                    !Number.isSafeInteger(Number(quantity)) ||
                    Number(quantity) <= 0
                  }
                >
                  {isPending ? (
                    <>
                      <LoaderCircle size={16} className="is-spinning" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={16} />
                      Confirm adjustment
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {feedback?.success && (
        <div
          className="admin-inventory-feedback is-success"
          role="status"
        >
          <CheckCircle2 size={16} />
          {feedback.message}
        </div>
      )}
    </div>
  );
}
