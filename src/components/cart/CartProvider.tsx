
"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type CartItem = {
  variantId: string;
  productSku: string;
  variantSku: string | null;
  slug: string;
  name: string;
  collectionName: string;
  size: string | null;
  color: string | null;
  unitPrice: string;
  currency: string;
  imagePath: string | null;
  availableQuantity: number;
  quantity: number;
};

type CartContextValue = {
  items: CartItem[];
  itemCount: number;

  // Only meaningful when the cart contains one currency.
  // Returns zero for mixed-currency carts.
  subtotal: number;

  // Correct subtotals grouped by original product currency.
  subtotalByCurrency: Record<string, number>;

  isLoaded: boolean;
  addItem: (item: CartItem) => boolean;
  updateQuantity: (variantId: string, quantity: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
};

const CartContext = createContext<CartContextValue | undefined>(undefined);

const CART_STORAGE_KEY = "avelune-cart";

function normalizeCurrency(currency: string): string {
  return currency.trim().toUpperCase();
}

function isValidCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== "object") return false;

  const item = value as Record<string, unknown>;
  const price = Number(item.unitPrice);

  return (
    typeof item.variantId === "string" &&
    item.variantId.length > 0 &&
    typeof item.productSku === "string" &&
    typeof item.slug === "string" &&
    typeof item.name === "string" &&
    typeof item.collectionName === "string" &&
    typeof item.unitPrice === "string" &&
    Number.isFinite(price) &&
    price >= 0 &&
    typeof item.currency === "string" &&
    /^[A-Za-z]{3}$/.test(item.currency) &&
    (typeof item.variantSku === "string" || item.variantSku === null) &&
    (typeof item.size === "string" || item.size === null) &&
    (typeof item.color === "string" || item.color === null) &&
    (typeof item.imagePath === "string" || item.imagePath === null) &&
    Number.isFinite(item.availableQuantity) &&
    Number.isInteger(item.availableQuantity) &&
    Number(item.availableQuantity) > 0 &&
    Number.isFinite(item.quantity) &&
    Number.isInteger(item.quantity) &&
    Number(item.quantity) > 0
  );
}

function restoreCart(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];

  const restored: CartItem[] = [];

  for (const entry of value) {
    if (!isValidCartItem(entry)) continue;

    const item: CartItem = {
      ...entry,
      currency: normalizeCurrency(entry.currency),
      availableQuantity: Math.floor(entry.availableQuantity),
      quantity: Math.min(
        Math.floor(entry.quantity),
        Math.floor(entry.availableQuantity)
      ),
    };

    if (item.quantity < 1) continue;

    const existingIndex = restored.findIndex(
      (existing) => existing.variantId === item.variantId
    );

    if (existingIndex >= 0) {
      const existing = restored[existingIndex];

      // A product variant must retain its original source currency.
      if (existing.currency !== item.currency) continue;

      restored[existingIndex] = {
        ...item,
        quantity: Math.min(
          existing.quantity + item.quantity,
          item.availableQuantity
        ),
      };
    } else {
      restored.push(item);
    }
  }

  return restored;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);

  const itemsRef = useRef<CartItem[]>([]);

  const commitItems = useCallback((nextItems: CartItem[]) => {
    itemsRef.current = nextItems;
    setItems(nextItems);
  }, []);

  // Restore saved cart after mounting.
  useEffect(() => {
    let restoredItems: CartItem[] = [];

    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);

      if (savedCart) {
        const parsed: unknown = JSON.parse(savedCart);
        restoredItems = restoreCart(parsed);
      }
    } catch {
      try {
        localStorage.removeItem(CART_STORAGE_KEY);
      } catch {
        // Keep the cart usable for this session.
      }
    }

    const frame = requestAnimationFrame(() => {
      commitItems(restoredItems);
      setHasLoaded(true);
    });

    return () => cancelAnimationFrame(frame);
  }, [commitItems]);

  // Persist changes after the initial restore.
  useEffect(() => {
    if (!hasLoaded) return;

    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // The cart remains usable for this session.
    }
  }, [items, hasLoaded]);

  const addItem = useCallback(
    (newItem: CartItem): boolean => {
      if (!isValidCartItem(newItem)) return false;

      const currentItems = itemsRef.current;
      const currency = normalizeCurrency(newItem.currency);

      const availableQuantity = Math.floor(newItem.availableQuantity);
      const requestedQuantity = Math.min(
        Math.max(1, Math.floor(newItem.quantity)),
        availableQuantity
      );

      if (availableQuantity < 1 || requestedQuantity < 1) {
        return false;
      }

      const existingItem = currentItems.find(
        (item) => item.variantId === newItem.variantId
      );

      let nextItems: CartItem[];

      if (existingItem) {
        // Never allow the same variant to change its original currency.
        if (existingItem.currency !== currency) {
          return false;
        }

        const nextQuantity = Math.min(
          existingItem.quantity + requestedQuantity,
          availableQuantity
        );

        if (nextQuantity <= existingItem.quantity) {
          return false;
        }

        nextItems = currentItems.map((item) =>
          item.variantId === newItem.variantId
            ? {
                ...item,
                quantity: nextQuantity,
                availableQuantity,
              }
            : item
        );
      } else {
        // Different products may have different original currencies.
        nextItems = [
          ...currentItems,
          {
            ...newItem,
            currency,
            quantity: requestedQuantity,
            availableQuantity,
          },
        ];
      }

      commitItems(nextItems);
      return true;
    },
    [commitItems]
  );

  const updateQuantity = useCallback(
    (variantId: string, quantity: number) => {
      if (!Number.isFinite(quantity)) return;

      const currentItems = itemsRef.current;

      const nextItems = currentItems
        .map((item) =>
          item.variantId === variantId
            ? {
                ...item,
                quantity: Math.min(
                  Math.max(1, Math.floor(quantity)),
                  item.availableQuantity
                ),
              }
            : item
        )
        .filter((item) => item.availableQuantity > 0);

      commitItems(nextItems);
    },
    [commitItems]
  );

  const removeItem = useCallback(
    (variantId: string) => {
      commitItems(
        itemsRef.current.filter((item) => item.variantId !== variantId)
      );
    },
    [commitItems]
  );

  const clearCart = useCallback(() => {
    commitItems([]);
  }, [commitItems]);

  const itemCount = items.reduce(
    (total, item) => total + item.quantity,
    0
  );

  // Calculate independent subtotals in each product's original currency.
  const subtotalByCurrency = items.reduce<Record<string, number>>(
    (totals, item) => {
      const currency = normalizeCurrency(item.currency);
      const lineTotal = Number(item.unitPrice) * item.quantity;

      totals[currency] = (totals[currency] || 0) + lineTotal;

      return totals;
    },
    {}
  );

  // Backward compatibility for existing single-currency consumers.
  // Never add unlike currencies together.
  const currencies = Object.keys(subtotalByCurrency);

  const subtotal =
    currencies.length === 1
      ? subtotalByCurrency[currencies[0]]
      : 0;

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal,
        subtotalByCurrency,
        isLoaded: hasLoaded,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart must be used within a CartProvider");
  }

  return context;
}

