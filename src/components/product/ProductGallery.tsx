
"use client";

import { useState } from "react";
import Image from "next/image";

import type { ProductImage } from "@/lib/storefront";

type ProductGalleryProps = {
  images: ProductImage[];
  productName: string;
};

export default function ProductGallery({
  images,
  productName,
}: ProductGalleryProps) {
  const sortedImages = [...images].sort(
    (a, b) => a.sortOrder - b.sortOrder
  );

  const [activeIndex, setActiveIndex] = useState(0);

  const activeImage = sortedImages[activeIndex];

  if (!activeImage) {
    return (
      <div className="product-gallery-empty">
        <span>AVELUNE</span>
        <p>Product photography coming soon.</p>
      </div>
    );
  }

  return (
    <div className="product-gallery">
      <div className="product-main-image">
        <Image
          key={activeImage.imagePath}
          src={activeImage.imagePath}
          alt={activeImage.altText || productName}
          fill
          priority
          sizes="(max-width: 760px) 100vw, 58vw"
          className="product-main-photo"
        />

        <span className="product-image-index">
          {String(activeIndex + 1).padStart(2, "0")} /{" "}
          {String(sortedImages.length).padStart(2, "0")}
        </span>
      </div>

      {sortedImages.length > 1 && (
        <div
          className="product-image-thumbnails"
          aria-label="Choose product image"
        >
          {sortedImages.map((image, index) => (
            <button
              key={image.imagePath}
              type="button"
              className={
                activeIndex === index
                  ? "product-thumbnail active"
                  : "product-thumbnail"
              }
              onClick={() => setActiveIndex(index)}
              aria-label={`View ${image.viewType} image`}
              aria-pressed={activeIndex === index}
            >
              <Image
                src={image.imagePath}
                alt={image.altText || `${productName} ${image.viewType}`}
                fill
                sizes="100px"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
