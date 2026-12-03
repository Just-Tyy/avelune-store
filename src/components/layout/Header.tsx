
"use client";

import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCart } from "@/components/cart/CartProvider";
import type { StorefrontSettings } from "@/lib/store-settings";
import {
  convertCurrency,
  type StoreExchangeRate,
} from "@/lib/currency-conversion";
import type { DisplayCurrency } from "@/lib/store-currency";
import {
  Menu,
  X,
  Search,
  ShoppingBag,
  ArrowUpRight,
  Sun,
  Moon,
  Monitor,
  Check,
  ChevronDown,
} from "lucide-react";

const links = [
  { label: "Home", href: "/" },
  { label: "Shop", href: "/shop" },
  { label: "Collections", href: "/#collections" },
  { label: "Contact", href: "/contact" },
];

type ThemeMode = "light" | "dark" | "system";

const themeOptions = [
  {
    value: "light" as ThemeMode,
    label: "Light",
    description: "A bright, porcelain-inspired experience.",
    icon: Sun,
  },
  {
    value: "dark" as ThemeMode,
    label: "Dark",
    description: "The signature AVELUNE night experience.",
    icon: Moon,
  },
  {
    value: "system" as ThemeMode,
    label: "System",
    description: "Follow your device appearance.",
    icon: Monitor,
  },
];

const currencyOptions: {
  value: DisplayCurrency;
  label: string;
  name: string;
  symbol: string;
}[] = [
  {
    value: "NGN",
    label: "NGN — Nigerian Naira",
    name: "Nigerian Naira",
    symbol: "₦",
  },
  {
    value: "USD",
    label: "USD — US Dollar",
    name: "US Dollar",
    symbol: "$",
  },
  {
    value: "GBP",
    label: "GBP — British Pound",
    name: "British Pound",
    symbol: "£",
  },
  {
    value: "EUR",
    label: "EUR — Euro",
    name: "Euro",
    symbol: "€",
  },
];

const fallbackSettings: StorefrontSettings = {
  store_name: "AVELUNE",
  store_description:
    "A different perspective on fashion. An expression of individuality.",
  logo_url: null,
  support_email: null,
  support_phone: null,
  country_code: "",
  currency_code: "",
  timezone: "",
  address_line: null,
  city: null,
  state_region: null,
  postal_code: null,
  instagram_url: null,
  pinterest_url: null,
  facebook_url: null,
  tiktok_url: null,
};

type HeaderProps = {
  settings?: StorefrontSettings;
  exchangeRates: StoreExchangeRate[];
  displayCurrency: DisplayCurrency;
};

function roundMoney(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

// Safely convert an individual cart item's unit price.
// The original cart item price and currency are never modified.
function safelyConvertCurrency(
  amount: number,
  sourceCurrency: string,
  targetCurrency: DisplayCurrency,
  exchangeRates: StoreExchangeRate[],
): number | null {
  if (!Number.isFinite(amount) || amount < 0) {
    return null;
  }

  try {
    const converted = convertCurrency(
      amount,
      sourceCurrency || "USD",
      targetCurrency,
      exchangeRates,
    );

    return Number.isFinite(converted)
      ? roundMoney(converted)
      : null;
  } catch {
    return null;
  }
}

function HeaderContent({
  settings,
  exchangeRates,
  displayCurrency,
}: {
  settings: StorefrontSettings;
  exchangeRates: StoreExchangeRate[];
  displayCurrency: DisplayCurrency;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const themeRef = useRef<HTMLDivElement>(null);

  const {
    items,
    itemCount,
    removeItem,
    updateQuantity,
  } = useCart();

  const [menuOpen, setMenuOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [theme, setTheme] = useState<ThemeMode>("system");
  const [themeLoaded, setThemeLoaded] = useState(false);
  const [activeHash, setActiveHash] = useState("");

  const [selectedCurrency, setSelectedCurrency] =
    useState<DisplayCurrency>(displayCurrency);

  const [currencySaving, setCurrencySaving] = useState(false);
  const [currencyError, setCurrencyError] = useState("");

  const storeName = settings.store_name || "AVELUNE";
  const logo =
    settings.logo_url || "/logos/avelune-full-logo-crisp.png";

  const currentCurrency =
    currencyOptions.find(
      (option) => option.value === selectedCurrency,
    ) ?? currencyOptions[0];

  // Keep the selector synchronized with the server-rendered preference.
  useEffect(() => {
    setSelectedCurrency(displayCurrency);
  }, [displayCurrency]);

  // Restore the saved appearance preference after mounting.
  useEffect(() => {
    let savedTheme: ThemeMode | null = null;

    try {
      const saved = localStorage.getItem("avelune-theme");

      if (
        saved === "light" ||
        saved === "dark" ||
        saved === "system"
      ) {
        savedTheme = saved;
      }
    } catch {
      // Use the default system theme if storage is unavailable.
    }

    const frame = requestAnimationFrame(() => {
      if (savedTheme) {
        setTheme(savedTheme);
      }

      setThemeLoaded(true);
    });

    return () => cancelAnimationFrame(frame);
  }, []);

  // Apply and persist the selected appearance.
  useEffect(() => {
    if (!themeLoaded) return;

    const root = document.documentElement;

    if (theme === "system") {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", theme);
    }

    try {
      localStorage.setItem("avelune-theme", theme);
    } catch {
      // Theme remains active for the current session.
    }
  }, [theme, themeLoaded]);

  useEffect(() => {
    const syncHash = () => setActiveHash(window.location.hash);

    syncHash();

    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);

    return () => {
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, []);

  useEffect(() => {
    const handleOutsideClick = (event: PointerEvent) => {
      if (
        themeRef.current &&
        !themeRef.current.contains(event.target as Node)
      ) {
        setThemeOpen(false);
      }
    };

    document.addEventListener("pointerdown", handleOutsideClick);

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick,
      );
    };
  }, []);

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
        setCartOpen(false);
        setSearchOpen(false);
        setThemeOpen(false);
      }
    };

    window.addEventListener("keydown", closeOnEscape);

    return () => window.removeEventListener("keydown", closeOnEscape);
  }, []);

  const closeAll = () => {
    setMenuOpen(false);
    setCartOpen(false);
    setSearchOpen(false);
    setThemeOpen(false);
  };

  const handleNavigation = (
    event: MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    closeAll();

    const [targetPath, targetHash] = href.split("#");
    const normalizedPath = targetPath || "/";
    const nextHash = targetHash ? `#${targetHash}` : "";

    setActiveHash(nextHash);

    if (normalizedPath !== pathname) return;

    event.preventDefault();

    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    const behavior: ScrollBehavior = prefersReducedMotion
      ? "auto"
      : "smooth";

    if (!targetHash) {
      if (window.location.hash) {
        window.history.pushState(null, "", normalizedPath);
      }

      window.scrollTo({ top: 0, behavior });
      return;
    }

    const nextUrl = `${normalizedPath}${nextHash}`;

    if (window.location.hash !== nextHash) {
      window.history.pushState(null, "", nextUrl);
    }

    const sectionId = decodeURIComponent(targetHash);

    window.requestAnimationFrame(() => {
      document.getElementById(sectionId)?.scrollIntoView({
        behavior,
        block: "start",
      });
    });
  };

  useEffect(() => {
    if (pathname !== "/" || !window.location.hash) return;

    const sectionId = decodeURIComponent(
      window.location.hash.slice(1),
    );

    let secondFrame = 0;

    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        document.getElementById(sectionId)?.scrollIntoView({
          behavior: "auto",
          block: "start",
        });
      });
    });

    return () => {
      window.cancelAnimationFrame(firstFrame);

      if (secondFrame) {
        window.cancelAnimationFrame(secondFrame);
      }
    };
  }, [pathname]);

  const selectTheme = (selectedTheme: ThemeMode) => {
    setTheme(selectedTheme);
    setThemeOpen(false);
  };

  // Save the customer's preferred display currency.
  const handleCurrencyChange = async (
    currency: DisplayCurrency,
  ) => {
    if (currency === selectedCurrency || currencySaving) return;

    const previousCurrency = selectedCurrency;

    setSelectedCurrency(currency);
    setCurrencySaving(true);
    setCurrencyError("");

    try {
      const response = await fetch("/api/store-currency", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ currency }),
      });

      if (!response.ok) {
        throw new Error("Unable to save currency preference.");
      }

      router.refresh();
    } catch {
      setSelectedCurrency(previousCurrency);
      setCurrencyError(
        "Currency preference could not be saved.",
      );
    } finally {
      setCurrencySaving(false);
    }
  };

  const currentTheme = themeOptions.find(
    (option) => option.value === theme,
  )!;

  const ThemeIcon = currentTheme.icon;

  const isActive = (href: string) => {
    if (href === "/") {
      return pathname === "/" && activeHash !== "#collections";
    }

    if (href === "/shop") {
      return (
        pathname.startsWith("/shop") ||
        pathname.startsWith("/products/")
      );
    }

    if (href === "/contact") {
      return pathname.startsWith("/contact");
    }

    if (href === "/#collections") {
      return pathname === "/" && activeHash === "#collections";
    }

    return false;
  };

  const formatPrice = (price: number, currency: string) =>
    new Intl.NumberFormat("en", {
      style: "currency",
      currency: currency || "USD",
      maximumFractionDigits: 2,
    }).format(price);

  // All cart drawer prices use the customer's selected display currency.
  const cartCurrency = selectedCurrency;

  // Convert the subtotal without changing the original cart item values.
  const convertedSubtotal = items.reduce<number | null>(
    (total, item) => {
      if (total === null) return null;

      const sourceLineTotal =
        Number(item.unitPrice) * item.quantity;

      if (!Number.isFinite(sourceLineTotal)) {
        return null;
      }

      const converted = safelyConvertCurrency(
        sourceLineTotal,
        item.currency || "USD",
        cartCurrency,
        exchangeRates,
      );

      return converted === null
        ? null
        : total + converted;
    },
    0,
  );

  const safeConvertedSubtotal =
    convertedSubtotal === null
      ? null
      : roundMoney(convertedSubtotal);

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          {/* Brand mark */}
          <Link
            className="header-brand"
            href="/"
            aria-label={`${storeName} home`}
            onClick={closeAll}
          >
            <Image
              src={logo}
              alt={storeName}
              width={4984}
              height={2352}
              priority
              className="header-logo"
              sizes="(max-width: 760px) 116px, 176px"
              unoptimized={Boolean(settings.logo_url)}
            />
          </Link>

          {/* Desktop navigation */}
          <nav className="header-nav" aria-label="Main navigation">
            {links.map((link) => {
              const active = isActive(link.href);

              return (
                <Link
                  key={link.label}
                  href={link.href}
                  onClick={(event) =>
                    handleNavigation(event, link.href)
                  }
                  className={active ? "active" : ""}
                  aria-current={active ? "page" : undefined}
                >
                  <span>{link.label}</span>
                  <span className="nav-indicator" aria-hidden="true" />
                </Link>
              );
            })}
          </nav>

          {/* Header actions */}
          <div className="header-actions">
            {/* Appearance dropdown */}
            <div className="theme-switcher" ref={themeRef}>
              <button
                className={`header-action theme-button theme-mode-${theme}`}
                data-theme-mode={theme}
                onClick={() => setThemeOpen((open) => !open)}
                aria-label={`Current theme: ${currentTheme.label}. Change theme`}
                aria-expanded={themeOpen}
                aria-haspopup="true"
                aria-controls="theme-dropdown"
                title={`Theme: ${currentTheme.label}`}
              >
                <span className="theme-button-icon">
                  <ThemeIcon size={16} strokeWidth={1.7} />
                </span>

                <span className="theme-button-label">
                  {currentTheme.label}
                </span>

                <ChevronDown
                  className={`theme-chevron ${
                    themeOpen ? "is-open" : ""
                  }`}
                  size={12}
                  strokeWidth={1.7}
                />
              </button>

              <AnimatePresence>
                {themeOpen && (
                  <motion.div
                    id="theme-dropdown"
                    className="theme-dropdown"
                    initial={{ opacity: 0, y: 9, scale: 0.97 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 7, scale: 0.98 }}
                    transition={{
                      duration: 0.22,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    role="group"
                    aria-label="Choose website appearance"
                  >
                    <div className="theme-dropdown-heading">
                      <span>YOUR EXPERIENCE</span>
                      <p>Choose an appearance</p>
                    </div>

                    <div className="theme-options">
                      {themeOptions.map((option) => {
                        const OptionIcon = option.icon;
                        const selected = theme === option.value;

                        return (
                          <button
                            key={option.value}
                            type="button"
                            className={`theme-option ${
                              selected ? "selected" : ""
                            }`}
                            onClick={() =>
                              selectTheme(option.value)
                            }
                            aria-pressed={selected}
                          >
                            <span
                              className={`theme-option-icon theme-option-icon-${option.value}`}
                            >
                              <OptionIcon
                                size={18}
                                strokeWidth={1.6}
                              />
                            </span>

                            <span className="theme-option-copy">
                              <span className="theme-option-name">
                                {option.label}
                              </span>

                              <span className="theme-option-description">
                                {option.description}
                              </span>
                            </span>

                            <span className="theme-option-check">
                              {selected && (
                                <Check
                                  size={15}
                                  strokeWidth={2}
                                />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="theme-dropdown-footer">
                      <span>{storeName}</span>
                      <span>PERSONALISE YOUR EXPERIENCE</span>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Clearly labelled shopping currency selector */}
            <div className="currency-switcher">
              <label
                className="currency-switcher-label"
                htmlFor="header-currency"
              >
                SHOPPING CURRENCY
              </label>

              <div className="currency-select-wrap">
                <span className="currency-select-symbol">
                  {currentCurrency.symbol}
                </span>

                <select
                  id="header-currency"
                  value={selectedCurrency}
                  disabled={currencySaving}
                  onChange={(event) =>
                    handleCurrencyChange(
                      event.target.value as DisplayCurrency,
                    )
                  }
                  aria-label="Choose the currency used to display shopping prices"
                  title="Choose your shopping currency"
                >
                  {currencyOptions.map((option) => (
                    <option
                      key={option.value}
                      value={option.value}
                    >
                      {option.label}
                    </option>
                  ))}
                </select>

                <ChevronDown
                  className="currency-select-chevron"
                  size={13}
                  strokeWidth={1.8}
                />
              </div>

              {currencySaving && (
                <span className="currency-saving-note">
                  Updating prices...
                </span>
              )}

              {currencyError && (
                <span className="currency-error" role="status">
                  {currencyError}
                </span>
              )}
            </div>

            {/* Search */}
            <div className="search-action-wrap">
              <button
                className="header-action search-button"
                onClick={() => setSearchOpen(true)}
                aria-label="Search the collection"
                aria-describedby="search-hover-preview"
              >
                <Search size={17} strokeWidth={1.7} />
                <span>Search</span>
              </button>

              <div
                className="search-hover-preview"
                id="search-hover-preview"
                aria-hidden="true"
              >
                <span className="search-preview-eyebrow">
                  DISCOVER {storeName.toUpperCase()}
                </span>

                <div className="search-preview-main">
                  <Search size={17} strokeWidth={1.5} />
                  <span>Explore the collection</span>
                  <ArrowUpRight size={16} />
                </div>

                <span className="search-preview-foot">
                  FIND YOUR NEXT SIGNATURE PIECE
                </span>
              </div>
            </div>

            {/* Shopping cart */}
            <button
              className="header-action bag-button"
              onClick={() => setCartOpen(true)}
              aria-label={`Open shopping cart, ${itemCount} items`}
            >
              <ShoppingBag size={17} strokeWidth={1.7} />
              <span>Cart</span>
              <span className="bag-count">{itemCount}</span>
            </button>
          </div>

          {/* Mobile menu trigger */}
          <button
            type="button"
            className={`mobile-menu-button ${
              menuOpen ? "is-open" : ""
            }`}
            onClick={() => setMenuOpen((open) => !open)}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
          >
            {menuOpen ? (
              <X size={22} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Menu size={22} strokeWidth={1.8} aria-hidden="true" />
            )}
          </button>
        </div>

        {/* Mobile navigation */}
        <AnimatePresence initial={false}>
          {menuOpen && (
            <motion.nav
              id="mobile-navigation"
              className="mobile-menu-panel"
              initial={{ opacity: 0, height: 0, y: -8 }}
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={{ opacity: 0, height: 0, y: -8 }}
              transition={{
                duration: 0.38,
                ease: [0.22, 1, 0.36, 1],
              }}
              aria-label="Mobile navigation"
            >
              <div className="mobile-menu-inner">
                <div className="mobile-menu-heading">
                  <span>EXPLORE {storeName.toUpperCase()}</span>
                  <span>MENU — 04</span>
                </div>

                <div className="mobile-menu-links">
                  {links.map((link, index) => {
                    const active = isActive(link.href);

                    return (
                      <motion.div
                        key={link.label}
                        className="mobile-menu-item"
                        initial={{ opacity: 0, x: -12 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          delay: index * 0.065,
                          duration: 0.3,
                        }}
                      >
                        <Link
                          href={link.href}
                          onClick={(event) =>
                            handleNavigation(event, link.href)
                          }
                          className={`mobile-menu-link ${
                            active ? "active" : ""
                          }`}
                          aria-current={active ? "page" : undefined}
                        >
                          <span className="mobile-link-number">
                            0{index + 1}
                          </span>

                          <span className="mobile-link-label">
                            {link.label}
                          </span>

                          <span className="mobile-link-indicator">
                            {active ? (
                              <span className="mobile-active-dot" />
                            ) : (
                              <ArrowUpRight
                                size={19}
                                strokeWidth={1.5}
                              />
                            )}
                          </span>
                        </Link>
                      </motion.div>
                    );
                  })}
                </div>

                {/* Mobile appearance controls */}
                <div className="mobile-menu-appearance">
                  <div className="mobile-appearance-heading">
                    <span>APPEARANCE</span>
                    <span>
                      {currentTheme.label.toUpperCase()} MODE
                    </span>
                  </div>

                  <div
                    className="mobile-appearance-options"
                    role="group"
                    aria-label="Choose website appearance"
                  >
                    {themeOptions.map((option) => {
                      const OptionIcon = option.icon;
                      const selected = theme === option.value;

                      return (
                        <button
                          key={option.value}
                          type="button"
                          className={`mobile-appearance-option ${
                            selected ? "selected" : ""
                          }`}
                          onClick={() =>
                            selectTheme(option.value)
                          }
                          aria-pressed={selected}
                        >
                          <OptionIcon
                            size={15}
                            strokeWidth={1.8}
                          />
                          <span>{option.label}</span>

                          {selected && (
                            <Check
                              className="mobile-appearance-check"
                              size={13}
                              strokeWidth={2.2}
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Mobile shopping currency selector */}
                <div className="mobile-currency-section">
                  <div className="mobile-currency-heading">
                    <div>
                      <span className="mobile-currency-eyebrow">
                        PERSONALISE YOUR SHOPPING
                      </span>

                      <h3>Shopping currency</h3>

                      <p>
                        Choose how product prices are displayed
                        throughout AVELUNE.
                      </p>
                    </div>

                    <span className="mobile-currency-current-symbol">
                      {currentCurrency.symbol}
                    </span>
                  </div>

                  <div
                    className="mobile-currency-options"
                    role="group"
                    aria-label="Choose shopping currency"
                  >
                    {currencyOptions.map((option) => {
                      const selected =
                        selectedCurrency === option.value;

                      return (
                        <button
                          key={option.value}
                          type="button"
                          className={`mobile-currency-option ${
                            selected ? "selected" : ""
                          }`}
                          disabled={currencySaving}
                          onClick={() =>
                            handleCurrencyChange(option.value)
                          }
                          aria-pressed={selected}
                        >
                          <span className="mobile-currency-option-symbol">
                            {option.symbol}
                          </span>

                          <span className="mobile-currency-option-copy">
                            <strong>{option.value}</strong>
                            <span>{option.name}</span>
                          </span>

                          <span className="mobile-currency-option-check">
                            {selected && (
                              <Check
                                size={15}
                                strokeWidth={2.2}
                              />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="mobile-currency-disclaimer">
                    Your selected currency changes how prices are
                    displayed. Your actual payment currency is
                    confirmed at checkout.
                  </p>

                  {currencySaving && (
                    <span className="mobile-currency-status">
                      Updating your shopping currency...
                    </span>
                  )}

                  {currencyError && (
                    <span
                      className="currency-error"
                      role="status"
                    >
                      {currencyError}
                    </span>
                  )}
                </div>

                <div className="mobile-menu-footer">
                  <span>CONSIDERED STYLE.</span>
                  <span>DISTINCTLY YOURS.</span>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      {/* Search overlay */}
      <AnimatePresence>
        {searchOpen && (
          <motion.div
            className="overlay-shell"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setSearchOpen(false);
              }
            }}
          >
            <motion.section
              className="search-panel"
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -24, opacity: 0 }}
              role="dialog"
              aria-modal="true"
              aria-label={`Search ${storeName}`}
            >
              <div className="drawer-heading">
                <span className="eyebrow">
                  DISCOVER {storeName.toUpperCase()}
                </span>

                <button
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                >
                  <X size={20} />
                </button>
              </div>

              <form action="/shop" className="search-form">
                <Search size={20} />

                <input
                  name="q"
                  autoFocus
                  placeholder="What are you looking for?"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                />

                <button type="submit" aria-label="Submit search">
                  <ArrowUpRight size={20} />
                </button>
              </form>

              <p className="search-hint">
                SEARCH THE {storeName.toUpperCase()} COLLECTION
              </p>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shopping cart drawer */}
      <AnimatePresence>
        {cartOpen && (
          <motion.div
            className="overlay-shell cart-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                setCartOpen(false);
              }
            }}
          >
            <motion.aside
              className="cart-drawer"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{
                type: "spring",
                damping: 28,
                stiffness: 240,
              }}
              role="dialog"
              aria-modal="true"
              aria-label="Shopping cart"
            >
              <div className="drawer-heading">
                <span className="eyebrow">
                  YOUR CART — {String(itemCount).padStart(2, "0")}
                </span>

                <button
                  onClick={() => setCartOpen(false)}
                  aria-label="Close cart"
                >
                  <X size={20} />
                </button>
              </div>

              {items.length === 0 ? (
                <div className="cart-empty-state">
                  <h2>
                    Your next favourite
                    <br />
                    <em>awaits.</em>
                  </h2>

                  <p>Your shopping cart is currently empty.</p>

                  <Link
                    href="/shop"
                    className="hero-button"
                    onClick={closeAll}
                  >
                    <span>EXPLORE THE COLLECTION</span>
                    <span className="hero-button-icon">↗</span>
                  </Link>
                </div>
              ) : (
                <div className="cart-filled-state">
                  <div className="cart-items">
                    {items.map((item) => {
                      const convertedUnitPrice =
                        safelyConvertCurrency(
                          Number(item.unitPrice),
                          item.currency || "USD",
                          cartCurrency,
                          exchangeRates,
                        );

                      return (
                        <div
                          className="cart-item"
                          key={item.variantId}
                        >
                          {item.imagePath ? (
                            <Image
                              src={item.imagePath}
                              alt={item.name}
                              width={100}
                              height={130}
                              className="cart-item-image"
                            />
                          ) : (
                            <div className="cart-item-image cart-item-image-placeholder" />
                          )}

                          <div className="cart-item-information">
                            <span className="cart-item-collection">
                              {item.collectionName}
                            </span>

                            <h3>{item.name}</h3>

                            <p>
                              {[item.size, item.color]
                                .filter(Boolean)
                                .join(" / ") || "One size"}
                            </p>

                            <span className="cart-item-price">
                              {convertedUnitPrice === null
                                ? "Price unavailable"
                                : formatPrice(
                                    convertedUnitPrice,
                                    cartCurrency,
                                  )}
                            </span>

                            <div className="cart-item-controls">
                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(
                                    item.variantId,
                                    item.quantity - 1,
                                  )
                                }
                                disabled={item.quantity <= 1}
                                aria-label={`Decrease quantity of ${item.name}`}
                              >
                                −
                              </button>

                              <span>{item.quantity}</span>

                              <button
                                type="button"
                                onClick={() =>
                                  updateQuantity(
                                    item.variantId,
                                    item.quantity + 1,
                                  )
                                }
                                disabled={
                                  item.quantity >=
                                  item.availableQuantity
                                }
                                aria-label={`Increase quantity of ${item.name}`}
                              >
                                +
                              </button>

                              <button
                                type="button"
                                className="cart-item-remove"
                                onClick={() =>
                                  removeItem(item.variantId)
                                }
                              >
                                REMOVE
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="cart-summary">
                    <div className="cart-subtotal">
                      <span>SUBTOTAL</span>

                      <strong>
                        {safeConvertedSubtotal === null
                          ? "Price unavailable"
                          : formatPrice(
                              safeConvertedSubtotal,
                              cartCurrency,
                            )}
                      </strong>
                    </div>

                    <p className="cart-display-currency-note">
                      Your cart prices are displayed in{" "}
                      <strong>
                        {currentCurrency.name} ({currentCurrency.value})
                      </strong>
                      . Your payment currency will be confirmed
                      at checkout.
                    </p>

                    <p>
                      Shipping and taxes calculated at checkout.
                    </p>

                    <Link
                      href="/checkout"
                      onClick={closeAll}
                      className="hero-button cart-checkout-button"
                    >
                      <span>PROCEED TO CHECKOUT</span>
                      <span className="hero-button-icon">↗</span>
                    </Link>

                    <Link
                      href="/shop"
                      onClick={closeAll}
                      className="cart-continue-shopping"
                    >
                      CONTINUE SHOPPING
                    </Link>
                  </div>
                </div>
              )}

              <span className="cart-drawer-foot">
                {storeName.toUpperCase()} — WEAR YOUR INDIVIDUALITY
              </span>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function HeaderFallback() {
  return (
    <header className="site-header" aria-hidden="true">
      <div className="header-inner" />
    </header>
  );
}

export default function Header({
  settings = fallbackSettings,
  exchangeRates,
  displayCurrency,
}: HeaderProps) {
  return (
    <Suspense fallback={<HeaderFallback />}>
      <HeaderContent
        settings={settings}
        exchangeRates={exchangeRates}
        displayCurrency={displayCurrency}
      />
    </Suspense>
  );
}


