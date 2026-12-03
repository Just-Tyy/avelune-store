
"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";

import type { Product } from "@/lib/storefront";
import {
  convertCurrency,
  type StoreExchangeRate,
} from "@/lib/currency-conversion";
import type { DisplayCurrency } from "@/lib/store-currency";

type ShopProductCardProps = {
  product: Product;
  index: number;
  fallbackCurrency: string;
  exchangeRates: StoreExchangeRate[];
  displayCurrency: DisplayCurrency;
};

function formatPrice(
  price: number | null,
  currency: string,
) {
  if (price === null || !Number.isFinite(price)) {
    return "Price available soon";
  }

  try {
    return new Intl.NumberFormat("en", {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(price);
  } catch {
    return `${currency} ${price.toFixed(2)}`;
  }
}

function normalizeViewType(value: string) {
  return value
    .toLowerCase()
    .replace(/[_-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getViewRank(viewType: string) {
  const type = normalizeViewType(viewType);

  if (type === "front" || type.includes("front view")) return 0;
  if (type === "back" || type.includes("back view")) return 1;

  if (
    type.includes("three quarter") ||
    type.includes("3/4") ||
    type.includes("threequarter")
  ) {
    return 2;
  }

  return 99;
}

export default function ShopProductCard({
  product,
  index,
  fallbackCurrency,
  exchangeRates,
  displayCurrency,
}: ShopProductCardProps) {
  const [isEngaged, setIsEngaged] = useState(false);
  const [activeImage, setActiveImage] = useState(0);

  const images = useMemo(() => {
    const sorted = [...product.images].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );

    const ranked = [...sorted].sort(
      (a, b) =>
        getViewRank(a.viewType) - getViewRank(b.viewType) ||
        a.sortOrder - b.sortOrder,
    );

    const unique = ranked.filter(
      (image, imageIndex, array) =>
        array.findIndex(
          (item) => item.imagePath === image.imagePath,
        ) === imageIndex,
    );

    return unique.slice(0, 3);
  }, [product.images]);

  useEffect(() => {
    if (!isEngaged || images.length < 2) return;

    const interval = window.setInterval(() => {
      setActiveImage((current) => (current + 1) % images.length);
    }, 2200);

    return () => window.clearInterval(interval);
  }, [isEngaged, images.length]);

  const engage = () => {
    if (images.length > 1) {
      setIsEngaged(true);
    }
  };

  const disengage = () => {
    setIsEngaged(false);
    setActiveImage(0);
  };

  // Preserve the original database currency and price.
  const sourceCurrency = (
    product.currency?.trim() ||
    fallbackCurrency.trim() ||
    "USD"
  ).toUpperCase();

  const sourcePrice =
    product.basePrice !== null &&
    product.basePrice !== undefined &&
    product.basePrice.trim() !== ""
      ? Number(product.basePrice)
      : null;

  // Convert only for customer-facing display.
  // Never write the converted amount back to the product.
  let convertedPrice: number | null = null;

  if (
    sourcePrice !== null &&
    Number.isFinite(sourcePrice) &&
    sourcePrice > 0
  ) {
    try {
      const result = convertCurrency(
        sourcePrice,
        sourceCurrency,
        displayCurrency,
        exchangeRates,
      );

      if (Number.isFinite(result) && result > 0) {
        convertedPrice = result;
      }
    } catch {
      convertedPrice = null;
    }
  }

  return (
    <Link
      href={`/product/${product.slug}`}
      className={`shop-product-card ${
        isEngaged ? "is-engaged" : ""
      }`}
      aria-label={`Discover ${product.name}`}
      onMouseEnter={engage}
      onMouseLeave={disengage}
      onFocus={engage}
      onBlur={disengage}
    >
      <div className="shop-product-image">
        {images.length > 0 ? (
          <div className="shop-card-image-stage">
            {images.map((image, imageIndex) => (
              <div
                key={image.imagePath}
                className={`shop-card-image-layer ${
                  activeImage === imageIndex ? "is-active" : ""
                }`}
                aria-hidden="true"
              >
                <Image
                  src={image.imagePath}
                  alt=""
                  fill
                  sizes="(max-width: 560px) 50vw, (max-width: 900px) 33vw, 25vw"
                  priority={index < 4 && imageIndex === 0}
                />
              </div>
            ))}
          </div>
        ) : (
          <span className="shop-product-image-fallback">
            AVELUNE
          </span>
        )}

        <div className="shop-card-image-shade" />

        {product.featured && (
          <span className="shop-product-badge">
            FEATURED
          </span>
        )}

        {images.length > 1 && (
          <div className="shop-card-view-counter" aria-hidden="true">
            <span className="shop-card-view-current">
              {String(activeImage + 1).padStart(2, "0")}
            </span>

            <span className="shop-card-view-divider">/</span>

            <span className="shop-card-view-total">
              {String(images.length).padStart(2, "0")}
            </span>
          </div>
        )}

        <div className="shop-card-discover">
          <span className="shop-card-discover-line" />

          <span className="shop-card-discover-label">
            EXPLORE THIS PIECE
          </span>

          <span className="shop-card-discover-arrow" aria-hidden="true">
            ↗
          </span>
        </div>
      </div>

      {images.length > 1 && (
        <div className="shop-card-image-progress" aria-hidden="true">
          {images.map((image, imageIndex) => (
            <span
              key={image.imagePath}
              className={activeImage === imageIndex ? "is-active" : ""}
            />
          ))}
        </div>
      )}

      <div className="shop-product-copy">
        <div className="shop-product-heading">
          <span className="shop-product-category">
            {product.category}
          </span>

          <h2>{product.name}</h2>
        </div>

        <span className="shop-product-price">
          {formatPrice(convertedPrice, displayCurrency)}
        </span>
      </div>

      <div className="shop-product-collection">
        <span>{product.collectionName}</span>
      </div>
    </Link>
  );
}
