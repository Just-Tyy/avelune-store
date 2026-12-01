
"use client";

import { useEffect, useRef, useState } from "react";

import { useCart } from "@/components/cart/CartProvider";
import type { ProductVariant } from "@/lib/storefront";

type ProductPurchasePanelProps = {
  imagePath: string | null;
  fallbackCurrency: string;
  product: {
    sku: string;
    name: string;
    slug: string;
    collectionName: string;
    category: string;
    description: string | null;
    materialDetails: string | null;
    basePrice: string | null;
    currency: string | null;
    variants: ProductVariant[];
  };
};

export default function ProductPurchasePanel({
  product,
  imagePath,
  fallbackCurrency,
}: ProductPurchasePanelProps) {
  const [selectedVariantId, setSelectedVariantId] =
    useState<string | null>(null);

  const [cartMessage, setCartMessage] = useState("");

  const previousCartState = useRef<{
    variantId: string | null;
    inCart: boolean;
    initialized: boolean;
  }>({
    variantId: null,
    inCart: false,
    initialized: false,
  });

  const { addItem, items, isLoaded } = useCart();

  const selectedVariant =
    product.variants.find(
      (variant) => variant.id === selectedVariantId,
    ) ?? null;

  const isInCart =
    selectedVariant !== null &&
    items.some(
      (item) => item.variantId === selectedVariant.id,
    );

  useEffect(() => {
    if (!isLoaded || !selectedVariantId) {
      return;
    }

    const previous = previousCartState.current;

    if (
      previous.initialized &&
      previous.variantId === selectedVariantId &&
      previous.inCart !== isInCart
    ) {
      setCartMessage(
        isInCart
          ? "This piece has been added to your cart."
          : "This piece has been removed from your cart.",
      );
    }

    previousCartState.current = {
      variantId: selectedVariantId,
      inCart: isInCart,
      initialized: true,
    };
  }, [isLoaded, selectedVariantId, isInCart]);

  const price =
    selectedVariant?.priceOverride ?? product.basePrice;

  const currency =
    product.currency?.trim() || fallbackCurrency.trim();

  const numericPrice =
    price !== null && price.trim() !== ""
      ? Number(price)
      : NaN;

  const hasValidPrice =
    Number.isFinite(numericPrice) && numericPrice >= 0;

  const formattedPrice =
    hasValidPrice && currency
      ? (() => {
          try {
            return new Intl.NumberFormat("en", {
              style: "currency",
              currency,
              maximumFractionDigits: 2,
            }).format(numericPrice);
          } catch {
            return `${currency} ${price}`;
          }
        })()
      : price
        ? `${currency} ${price}`.trim()
        : "Price available soon";

  const hasVariants = product.variants.length > 0;

  const isAvailable =
    selectedVariant !== null &&
    selectedVariant.isActive &&
    selectedVariant.availableQuantity > 0;

  const canAddToCart =
    selectedVariant !== null &&
    isAvailable &&
    hasValidPrice &&
    currency.length > 0;

  const productDescription = product.description?.trim() || "";
  const materialInformation = product.materialDetails?.trim() || "";

  const getVariantStockLabel = (variant: ProductVariant) => {
    if (!variant.isActive) {
      return "Unavailable";
    }

    const quantity = Math.max(
      0,
      Number(variant.availableQuantity) || 0,
    );

    if (quantity === 0) {
      return "Out of stock";
    }

    if (quantity <= 3) {
      return `${quantity} left`;
    }

    return `${quantity} available`;
  };

  const getVariantStockClass = (variant: ProductVariant) => {
    if (!variant.isActive || variant.availableQuantity <= 0) {
      return "out-of-stock";
    }

    if (variant.availableQuantity <= 3) {
      return "low-stock";
    }

    return "in-stock";
  };

  const handleAddToCart = () => {
    if (!selectedVariant || !canAddToCart || price === null) {
      return;
    }

    const added = addItem({
      variantId: selectedVariant.id,
      productSku: product.sku,
      variantSku: selectedVariant.variantSku,
      slug: product.slug,
      name: product.name,
      collectionName: product.collectionName,
      size: selectedVariant.size,
      color: selectedVariant.color,
      unitPrice: price,
      currency,
      imagePath,
      availableQuantity: selectedVariant.availableQuantity,
      quantity: 1,
    });

    if (!added) {
      setCartMessage(
        "Unable to add this item. Please check your cart currency and available stock.",
      );
    }
  };

  return (
    <div className="product-information">
      <div className="product-information-top">
        <span className="product-collection-label">
          {product.collectionName}
        </span>

        <span className="product-sku">
          REF. {product.sku}
        </span>
      </div>

      <span className="product-category">
        {product.category}
      </span>

      <h1 className="product-title">
        {product.name}
      </h1>

      <p className="product-price">
        {formattedPrice}
      </p>

      <div className="product-information-divider" />

      <p className="product-description">
        {productDescription ||
          "A considered expression of modern individuality, selected for its distinctive character and place within a contemporary wardrobe."}
      </p>

      {materialInformation && (
        <div className="product-material">
          <span>MATERIAL & DETAILS</span>
          <p>{materialInformation}</p>
        </div>
      )}

      <div className="product-variant-section">
        <div className="product-variant-heading">
          <div className="product-variant-heading-main">
            <span>SIZE & SELECTION</span>
            <small>Choose your preferred size</small>
          </div>

          {selectedVariant && (
            <span className="product-selected-label">
              SELECTED —{" "}
              {[
                selectedVariant.size,
                selectedVariant.color,
              ]
                .filter(Boolean)
                .join(" / ")}
            </span>
          )}
        </div>

        {hasVariants ? (
          <div className="product-variant-options">
            {product.variants.map((variant) => {
              const label = [
                variant.size,
                variant.color,
              ]
                .filter(Boolean)
                .join(" / ") || "One size";

              const isSelected =
                selectedVariantId === variant.id;

              const isVariantAvailable =
                variant.isActive &&
                variant.availableQuantity > 0;

              const stockLabel =
                getVariantStockLabel(variant);

              const stockClass =
                getVariantStockClass(variant);

              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={!isVariantAvailable}
                  onClick={() => {
                    setSelectedVariantId(variant.id);
                    setCartMessage("");
                  }}
                  className={[
                    "product-variant-option",
                    isSelected ? "selected" : "",
                    !isVariantAvailable ? "unavailable" : "",
                  ].join(" ")}
                  aria-pressed={isSelected}
                  aria-label={`${label}, ${stockLabel}`}
                  title={`${label} — ${stockLabel}`}
                >
                  <span className="variant-size">
                    {variant.size || "ONE SIZE"}
                  </span>

                  {variant.color && (
                    <span className="variant-color">
                      {variant.color}
                    </span>
                  )}

                  <span
                    className={`variant-stock-label ${stockClass}`}
                  >
                    {stockLabel}
                  </span>

                  <span
                    className="variant-check"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="product-variant-note">
            Variant details will be available soon.
          </p>
        )}
      </div>

      {selectedVariant && (
        <div
          className={`product-stock-status ${
            getVariantStockClass(selectedVariant)
          }`}
          aria-live="polite"
        >
          {selectedVariant.isActive &&
          selectedVariant.availableQuantity > 0 ? (
            <>
              <span>
                {selectedVariant.availableQuantity <= 3
                  ? "Limited availability"
                  : "Available"}
              </span>

              <strong>
                {selectedVariant.availableQuantity}{" "}
                {selectedVariant.availableQuantity === 1
                  ? "piece"
                  : "pieces"}{" "}
                available
              </strong>
            </>
          ) : (
            <strong>Currently out of stock</strong>
          )}
        </div>
      )}

      <button
        type="button"
        className={`product-add-button${isInCart ? " is-added" : ""}`}
        disabled={!canAddToCart}
        onClick={handleAddToCart}
        title={
          !selectedVariant
            ? "Please select a variant first."
            : !isAvailable
              ? "This variant is currently unavailable."
              : !hasValidPrice || !currency
                ? "Product pricing is not yet available."
                : isInCart
                  ? "Add another quantity to your cart."
                  : "Add this item to your cart."
        }
      >
        {isInCart
          ? "IN YOUR CART"
          : !selectedVariant
            ? "SELECT A VARIANT"
            : !isAvailable
              ? "CURRENTLY UNAVAILABLE"
              : !hasValidPrice || !currency
                ? "PRICE UNAVAILABLE"
                : "ADD TO CART"}
      </button>

      <p
        className="product-purchase-note"
        aria-live="polite"
      >
        {cartMessage ||
          (isInCart
            ? "This piece is in your cart."
            : "Choose your preferred option to check availability and add this piece to your cart.")}
      </p>

      <section
        className="product-details-section"
        aria-label="Product information"
      >
        <div className="product-details-intro">
          <span>THE DETAILS</span>
          <p>Everything worth knowing about this piece.</p>
        </div>

        <div className="product-details-list">
          <details>
            <summary>
              <span className="product-detail-number">01</span>
              <span className="product-detail-title">
                PRODUCT DETAILS
              </span>
              <span
                className="product-detail-symbol"
                aria-hidden="true"
              />
            </summary>

            <div className="product-detail-content">
              <h3>Designed with intention.</h3>
              <p>
                {productDescription ||
                  `${product.name} is part of the AVELUNE approach to considered personal style. Its design and character offer another way to express individuality through what you wear.`}
              </p>
            </div>
          </details>

          <details>
            <summary>
              <span className="product-detail-number">02</span>
              <span className="product-detail-title">
                COMPOSITION & CARE
              </span>
              <span
                className="product-detail-symbol"
                aria-hidden="true"
              />
            </summary>

            <div className="product-detail-content">
              <h3>
                Know what you wear. Care for what you keep.
              </h3>

              <p>
                {materialInformation ||
                  "Material composition and specific care guidance for this piece have not yet been provided. Verified product information should be consulted before making care decisions."}
              </p>

              {materialInformation && (
                <p className="product-detail-secondary">
                  For care instructions, follow the verified guidance
                  supplied with this product.
                </p>
              )}
            </div>
          </details>

          <details>
            <summary>
              <span className="product-detail-number">03</span>
              <span className="product-detail-title">
                DELIVERY & RETURNS
              </span>
              <span
                className="product-detail-symbol"
                aria-hidden="true"
              />
            </summary>

            <div className="product-detail-content">
              <h3>
                A considered experience beyond the purchase.
              </h3>

              <p>
                Information on delivery options, applicable charges,
                estimated timelines and return eligibility will be
                clearly communicated before an order is placed.
              </p>
            </div>
          </details>
        </div>
      </section>
    </div>
  );
}
