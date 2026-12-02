
"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type FormEvent,
} from "react";
import { useRouter } from "next/navigation";

/* =========================================================
   TYPES
========================================================= */

type ShopCollection = {
  slug: string;
  name: string;
};

type SortOption =
  | "featured"
  | "price-asc"
  | "price-desc"
  | "name";

type DropdownOption = {
  value: string;
  label: string;
};

type DropdownProps = {
  label: string;
  value: string;
  options: DropdownOption[];
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelect: (value: string) => void;
};

/* =========================================================
   CUSTOM EDITORIAL DROPDOWN
========================================================= */

function ShopDropdown({
  label,
  value,
  options,
  isOpen,
  onToggle,
  onClose,
  onSelect,
}: DropdownProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const generatedId = useId();
  const menuId = `shop-dropdown-${generatedId}`;

  const selectedOption =
    options.find((option) => option.value === value) ??
    options[0];

  useEffect(() => {
    if (!isOpen) return;

    function handlePointerDown(event: PointerEvent) {
      if (
        rootRef.current &&
        !rootRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const firstOption =
      menuRef.current?.querySelector<HTMLButtonElement>(
        ".shop-dropdown-option"
      );

    firstOption?.focus();
  }, [isOpen]);

  function handleOptionKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    const optionButtons =
      menuRef.current?.querySelectorAll<HTMLButtonElement>(
        ".shop-dropdown-option"
      );

    if (!optionButtons?.length) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      optionButtons[(index + 1) % optionButtons.length].focus();
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      optionButtons[
        (index - 1 + optionButtons.length) %
          optionButtons.length
      ].focus();
    }

    if (event.key === "Home") {
      event.preventDefault();
      optionButtons[0].focus();
    }

    if (event.key === "End") {
      event.preventDefault();
      optionButtons[optionButtons.length - 1].focus();
    }

    if (event.key === "Tab") {
      onClose();
    }
  }

  function handleSelect(optionValue: string) {
    onSelect(optionValue);
    triggerRef.current?.focus();
  }

  return (
    <div
      className={`shop-select-field shop-filter-dropdown ${
        isOpen ? "is-open" : ""
      }`}
      ref={rootRef}
    >
      <button
        ref={triggerRef}
        type="button"
        className="shop-dropdown-trigger"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={menuId}
        onClick={onToggle}
      >
        <span className="shop-dropdown-value">
          {selectedOption?.label ?? label}
        </span>

        <span
          className="shop-dropdown-chevron"
          aria-hidden="true"
        >
          <svg viewBox="0 0 12 12" fill="none">
            <path
              d="M2.25 4.25 6 8l3.75-3.75"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </button>

      {isOpen && (
        <div
          ref={menuRef}
          className="shop-dropdown-menu"
          id={menuId}
          role="listbox"
          aria-label={label}
        >
          <span className="shop-dropdown-menu-heading">
            {label}
          </span>

          {options.map((option, index) => {
            const selected = option.value === value;

            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                className={`shop-dropdown-option ${
                  selected ? "is-selected" : ""
                }`}
                style={
                  {
                    "--option-index": index,
                  } as CSSProperties
                }
                onClick={() => handleSelect(option.value)}
                onKeyDown={(event) =>
                  handleOptionKeyDown(event, index)
                }
              >
                <span>{option.label}</span>

                <span
                  className="shop-dropdown-option-indicator"
                  aria-hidden="true"
                >
                  {selected ? "✓" : ""}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* =========================================================
   SHOP FILTERS
========================================================= */

type ShopFiltersProps = {
  collections: ShopCollection[];
  collectionSlug: string;
  sort: SortOption;
  query: string;
  resultCount: number;
};

export default function ShopFilters({
  collectionSlug,
  sort,
  query,
  resultCount,
}: ShopFiltersProps) {
  const router = useRouter();

  const [selectedSort, setSelectedSort] =
    useState<SortOption>(sort);

  const [openDropdown, setOpenDropdown] =
    useState<"sort" | null>(null);

  // Keep sorting synchronized with URL changes.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setSelectedSort(sort);
    });

    return () => cancelAnimationFrame(frame);
  }, [collectionSlug, sort]);

  const closeDropdown = useCallback(() => {
    setOpenDropdown(null);
  }, []);

  /* BUILD THE SHOP URL */

  const navigateWithFilters = useCallback(
    (nextSort: SortOption) => {
      const params = new URLSearchParams();

      if (query) {
        params.set("q", query);
      }

      if (collectionSlug) {
        params.set("collection", collectionSlug);
      }

      if (nextSort !== "featured") {
        params.set("sort", nextSort);
      }

      const search = params.toString();

      router.push(
        search
          ? `/shop?${search}#shop-catalogue`
          : "/shop#shop-catalogue"
      );
    },
    [collectionSlug, query, router]
  );

  /* SELECT SORT ORDER */

  function handleSortSelect(value: string) {
    const nextSort = value as SortOption;

    setSelectedSort(nextSort);
    closeDropdown();
    navigateWithFilters(nextSort);
  }

  /* APPLY SEARCH AND CURRENT FILTERS */

  function handleApply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    const searchQuery = String(
      formData.get("q") ?? ""
    ).trim();

    const collection = String(
      formData.get("collection") ?? ""
    );

    const sortValue = String(
      formData.get("sort") ?? "featured"
    ) as SortOption;

    const params = new URLSearchParams();

    if (searchQuery) {
      params.set("q", searchQuery);
    }

    if (collection) {
      params.set("collection", collection);
    }

    if (sortValue !== "featured") {
      params.set("sort", sortValue);
    }

    const search = params.toString();

    const destination = search
      ? `/shop?${search}#shop-catalogue`
      : "/shop#shop-catalogue";

    router.push(destination, { scroll: false });

    // Scroll after navigation has had time to update the page.
    window.setTimeout(() => {
      document
        .getElementById("shop-catalogue")
        ?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
    }, 350);
  }

  /* SORT OPTIONS */

  const sortOptions: DropdownOption[] = [
    {
      value: "featured",
      label: "Featured",
    },
    {
      value: "price-asc",
      label: "Price: Low to High",
    },
    {
      value: "price-desc",
      label: "Price: High to Low",
    },
    {
      value: "name",
      label: "Name: A to Z",
    },
  ];

  return (
    <div className="shop-toolbar">
      <form
        className="shop-filters"
        action="/shop"
        method="get"
        onSubmit={handleApply}
      >
        {/* SEARCH */}

        <label className="shop-search-field">
          <span className="sr-only">Search products</span>

          <input
            type="search"
            name="q"
            placeholder="Search pieces, categories..."
            defaultValue={query}
          />
        </label>

        {/* PRESERVE ACTIVE COLLECTION */}

        <input
          type="hidden"
          name="collection"
          value={collectionSlug}
        />

        {/* PRESERVE SORT SELECTION */}

        <input
          type="hidden"
          name="sort"
          value={selectedSort}
        />

        {/* SORT */}

        <ShopDropdown
          label="SORT PRODUCTS"
          value={selectedSort}
          options={sortOptions}
          isOpen={openDropdown === "sort"}
          onToggle={() => {
            setOpenDropdown((current) =>
              current === "sort" ? null : "sort"
            );
          }}
          onClose={closeDropdown}
          onSelect={handleSortSelect}
        />

        {/* APPLY */}

        <button
          type="submit"
          className="shop-filter-submit"
        >
          APPLY
        </button>
      </form>

      {/* DYNAMIC PRODUCT COUNT */}

      <span className="shop-result-count" aria-live="polite">
        {resultCount}{" "}
        {resultCount === 1 ? "PIECE" : "PIECES"}
      </span>
    </div>
  );
}
