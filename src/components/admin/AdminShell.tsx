
"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  LayoutDashboard,
  Package,
  Boxes,
  Layers3,
  ShoppingBag,
  Users,
  Trash2,
  Settings,
  Star,
  Sun,
  Moon,
  Monitor,
  ArrowUpRight,
  ChevronDown,
  Check,
} from "lucide-react";

import type { AdminRole } from "@/lib/admin/authorization";

type AdminShellProps = {
  children: ReactNode;
  role: AdminRole;
};

type ThemeMode = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "avelune-admin-theme";

const navigationGroups = [
  {
    label: "Overview",
    items: [
      { label: "Overview", href: "/admin", icon: LayoutDashboard },
    ],
  },
  {
    label: "Catalogue",
    items: [
      { label: "Products", href: "/admin/products", icon: Package },
      { label: "Collections", href: "/admin/collections", icon: Layers3 },
      { label: "Inventory", href: "/admin/inventory", icon: Boxes },
      { label: "Deleted Items", href: "/admin/deleted", icon: Trash2 },
    ],
  },
  {
    label: "Sales & Customers",
    items: [
      { label: "Orders", href: "/admin/orders", icon: ShoppingBag },
      { label: "Customers", href: "/admin/customers", icon: Users },
    ],
  },
  {
    label: "Engagement",
    items: [
      { label: "Reviews", href: "/admin/reviews", icon: Star },
    ],
  },
  {
    label: "Configuration",
    items: [
      { label: "Settings", href: "/admin/settings", icon: Settings },
    ],
  },
];

const themeOptions = [
  {
    value: "light" as const,
    label: "Light",
    description: "A warm, considered workspace.",
    icon: Sun,
  },
  {
    value: "dark" as const,
    label: "Dark",
    description: "A deeper, low-light experience.",
    icon: Moon,
  },
  {
    value: "system" as const,
    label: "System",
    description: "Follow your device appearance.",
    icon: Monitor,
  },
];

export default function AdminShell({
  children,
  role,
}: AdminShellProps) {
  const pathname = usePathname();

  const [theme, setTheme] = useState<ThemeMode>("system");
  const [themeLoaded, setThemeLoaded] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isCompact, setIsCompact] = useState(false);

  const rootRef = useRef<HTMLDivElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  const activeTheme =
    themeOptions.find((option) => option.value === theme) ??
    themeOptions[2];

  const ActiveThemeIcon = activeTheme.icon;

  // Load the saved appearance preference.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);

        if (
          savedTheme === "light" ||
          savedTheme === "dark" ||
          savedTheme === "system"
        ) {
          setTheme(savedTheme);
        }
      } catch {
        // Continue with system appearance.
      }

      setThemeLoaded(true);
    });

    return () => cancelAnimationFrame(frame);
  }, []);

  // Save the selected appearance.
  useEffect(() => {
    if (!themeLoaded) return;

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Keep the selected theme for this session.
    }
  }, [theme, themeLoaded]);

  // Measure the actual available layout space.
  useEffect(() => {
    const rootElement = rootRef.current;
    const sidebarElement = sidebarRef.current;

    if (!rootElement || !sidebarElement) return;

    let frame = 0;

    const measureLayout = () => {
      cancelAnimationFrame(frame);

      frame = requestAnimationFrame(() => {
        const rootWidth = rootElement.clientWidth;
        const sidebarWidth =
          sidebarElement.getBoundingClientRect().width;

        const minimumMainWidth = 680;

        const shouldUseDrawer =
          rootWidth < sidebarWidth + minimumMainWidth;

        setIsCompact((current) =>
          current === shouldUseDrawer ? current : shouldUseDrawer
        );
      });
    };

    const observer = new ResizeObserver(measureLayout);

    observer.observe(rootElement);
    observer.observe(sidebarElement);

    measureLayout();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  // Restore the normal sidebar layout when space is available.
  useEffect(() => {
    if (isCompact) return;

    const frame = requestAnimationFrame(() => {
      setMobileOpen(false);
    });

    return () => cancelAnimationFrame(frame);
  }, [isCompact]);

  // Lock background scrolling while the drawer is open.
  useEffect(() => {
    if (!isCompact || !mobileOpen) return;

    const previousOverflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isCompact, mobileOpen]);

  // Move keyboard focus into the drawer when it opens.
  useEffect(() => {
    if (!isCompact || !mobileOpen) return;

    const frame = requestAnimationFrame(() => {
      sidebarRef.current
        ?.querySelector<HTMLButtonElement>(".admin-mobile-close")
        ?.focus();
    });

    return () => cancelAnimationFrame(frame);
  }, [isCompact, mobileOpen]);

  // Close open menus when clicking outside or pressing Escape.
  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      const target = event.target as Node;

      if (
        themeMenuRef.current &&
        !themeMenuRef.current.contains(target)
      ) {
        setThemeMenuOpen(false);
      }

      if (
        isCompact &&
        mobileOpen &&
        sidebarRef.current &&
        !sidebarRef.current.contains(target) &&
        !menuButtonRef.current?.contains(target)
      ) {
        setMobileOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape") return;

      setThemeMenuOpen(false);

      if (isCompact && mobileOpen) {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCompact, mobileOpen]);

  // Close temporary navigation and appearance menus after navigation.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      setMobileOpen(false);
      setThemeMenuOpen(false);
    });

    return () => cancelAnimationFrame(frame);
  }, [pathname]);

  function closeNavigation() {
    setMobileOpen(false);

    if (isCompact) {
      menuButtonRef.current?.focus();
    }
  }

  function selectTheme(nextTheme: ThemeMode) {
    setTheme(nextTheme);
    setThemeMenuOpen(false);
  }

  return (
    <div
      ref={rootRef}
      className={`admin-root admin-theme-${theme} ${
        isCompact ? "admin-layout-compact" : "admin-layout-expanded"
      }`}
      data-theme={theme}
    >
      {/* DRAWER BACKDROP */}

      <button
        type="button"
        className={`admin-mobile-backdrop ${
          mobileOpen ? "is-visible" : ""
        }`}
        aria-label="Close navigation"
        aria-hidden={!mobileOpen}
        tabIndex={mobileOpen ? 0 : -1}
        onClick={closeNavigation}
      />

      {/* SIDEBAR */}

      <aside
        id="avelune-admin-sidebar"
        ref={sidebarRef}
        className={`admin-sidebar ${
          mobileOpen ? "admin-sidebar-open" : ""
        }`}
        aria-label="Administration navigation"
        aria-hidden={isCompact ? !mobileOpen : undefined}
        inert={isCompact && !mobileOpen}
      >
        {/* BRAND */}

        <div className="admin-brand">
          <Link
            href="/admin"
            className="admin-brand-mark"
            aria-label="AVELUNE administration overview"
            onClick={() => setMobileOpen(false)}
          >
            <span className="admin-brand-orbit" aria-hidden="true" />
            <span className="admin-brand-ring" aria-hidden="true" />

            <Image
              src="/logos/avelune-monogram.png"
              alt="AVELUNE monogram"
              width={54}
              height={54}
              priority
              className="admin-brand-image"
            />
          </Link>

          <div className="admin-brand-copy">
            <span>AVELUNE</span>
            <small>ADMINISTRATION</small>
          </div>

          <button
            type="button"
            className="admin-mobile-close"
            onClick={closeNavigation}
            aria-label="Close navigation"
            tabIndex={isCompact && mobileOpen ? 0 : -1}
          >
            <span className="admin-control-line" />
            <span className="admin-control-line" />
          </button>
        </div>

        <div className="admin-sidebar-divider" />

        {/* GROUPED NAVIGATION */}

        <nav className="admin-navigation">
          {navigationGroups.map((group) => (
            <div
              className="admin-nav-group"
              key={group.label}
            >
              <div className="admin-nav-heading">
                {group.label}
              </div>

              {group.items.map((item) => {
                const Icon = item.icon;

                const active =
                  pathname === item.href ||
                  (item.href !== "/admin" &&
                    pathname.startsWith(`${item.href}/`));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`admin-nav-item ${
                      active ? "admin-nav-active" : ""
                    }`}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setMobileOpen(false)}
                  >
                    <Icon size={17} strokeWidth={1.7} />
                    <span>{item.label}</span>

                    {active && (
                      <span className="admin-nav-indicator" />
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        {/* SIDEBAR FOOTER */}

        <div className="admin-sidebar-bottom">
          <div className="admin-access-card">
            <span className="admin-access-dot" />

            <div>
              <strong>OWNER ACCESS</strong>
              <small>{role.replace("_", " ").toUpperCase()}</small>
            </div>
          </div>

          <a
            href="/"
            className="admin-store-link"
            target="_blank"
            rel="noreferrer"
          >
            <span>View storefront</span>
            <ArrowUpRight size={15} />
          </a>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}

      <div className="admin-main">
        {/* TOPBAR */}

        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              ref={menuButtonRef}
              type="button"
              className={`admin-menu-toggle ${
                mobileOpen ? "is-active" : ""
              }`}
              onClick={() => {
                if (!mobileOpen) {
                  setMobileOpen(true);
                }
              }}
              aria-label={
                mobileOpen ? "Close navigation" : "Open navigation"
              }
              aria-expanded={mobileOpen}
              aria-controls="avelune-admin-sidebar"
              tabIndex={isCompact ? 0 : -1}
            >
              <span className="admin-control-line" />
              <span className="admin-control-line" />
              <span className="admin-control-line" />
            </button>

            <div className="admin-breadcrumb">
              <span>AVELUNE</span>
              <span className="admin-breadcrumb-separator">/</span>
              <strong>ADMIN</strong>
            </div>
          </div>

          <div className="admin-topbar-right">
            <span className="admin-session-label">
              PRIVATE WORKSPACE
            </span>

            {/* APPEARANCE SWITCHER */}

            <div
              className={`admin-appearance ${
                themeMenuOpen ? "is-open" : ""
              }`}
              ref={themeMenuRef}
            >
              <button
                type="button"
                className="admin-appearance-trigger"
                aria-haspopup="dialog"
                aria-expanded={themeMenuOpen}
                aria-label={`Appearance: ${activeTheme.label}`}
                onClick={() =>
                  setThemeMenuOpen((open) => !open)
                }
              >
                <span className="admin-appearance-icon">
                  <ActiveThemeIcon size={16} strokeWidth={1.7} />
                </span>

                <span className="admin-appearance-copy">
                  <strong>{activeTheme.label}</strong>
                </span>

                <ChevronDown
                  size={15}
                  className="admin-appearance-chevron"
                />
              </button>

              {themeMenuOpen && (
                <div
                  className="admin-appearance-menu"
                  role="dialog"
                  aria-label="Choose appearance"
                >
                  <div className="admin-appearance-heading">
                    <span>PERSONAL PREFERENCE</span>
                    <p>Choose your workspace appearance.</p>
                  </div>

                  <div className="admin-appearance-options">
                    {themeOptions.map((option) => {
                      const Icon = option.icon;
                      const selected = theme === option.value;

                      return (
                        <button
                          type="button"
                          key={option.value}
                          className={`admin-appearance-option ${
                            selected ? "is-selected" : ""
                          }`}
                          onClick={() => selectTheme(option.value)}
                          aria-pressed={selected}
                        >
                          <span
                            className={`admin-appearance-option-icon is-${option.value}`}
                          >
                            <Icon size={17} strokeWidth={1.7} />
                          </span>

                          <span className="admin-appearance-option-copy">
                            <strong>{option.label}</strong>
                            <small>{option.description}</small>
                          </span>

                          <span className="admin-appearance-check">
                            {selected && (
                              <Check size={13} strokeWidth={2.2} />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="admin-appearance-footer">
                    <span>AVELUNE</span>
                    <span>WORKSPACE APPEARANCE</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* PAGE CONTENT */}

        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
