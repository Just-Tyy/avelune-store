
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";

import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

import ProductGallery from "@/components/product/ProductGallery";
import ProductPurchasePanel from "@/components/product/ProductPurchasePanel";
import ProductReviews from "@/components/storefront/ProductReviews";

import { getProductBySlug } from "@/lib/storefront";
import { getStorefrontSettings } from "@/lib/store-settings";
import { getApprovedProductReviews } from "@/lib/product-reviews";

import "@/components/storefront/product-reviews.css";

/* =========================================================
   ALLOW BLOCKING STOREFRONT DATA ACCESS
========================================================= */

export const instant = false;

type ProductPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

/* =========================================================
   PRODUCT CONTENT
========================================================= */

async function ProductContent({ params }: ProductPageProps) {
  const { slug } = await params;

  const [product, settings] = await Promise.all([
    getProductBySlug(slug),
    getStorefrontSettings(),
  ]);

  if (!product) {
    notFound();
  }

  const [reviews] = await Promise.all([
    getApprovedProductReviews(product.sku),
  ]);

  const cartImage =
    product.images.find(
      (image) => image.viewType === "front",
    ) ??
    product.images[0] ??
    null;

  return (
    <main className="site-shell">
      <AnnouncementBar />

      <Header settings={settings} />

      <section className="product-page">
        <div className="product-breadcrumb">
          <Link href="/">HOME</Link>
          <span>/</span>
          <Link href="/shop">SHOP</Link>
          <span>/</span>
          <span>{product.collectionName.toUpperCase()}</span>
        </div>

        <div className="product-layout">
          <ProductGallery
            images={product.images}
            productName={product.name}
          />

          <ProductPurchasePanel
            product={{
              sku: product.sku,
              name: product.name,
              slug: product.slug,
              collectionName: product.collectionName,
              category: product.category,
              description: product.description,
              materialDetails: product.materialDetails,
              basePrice: product.basePrice,
              currency: product.currency,
              variants: product.variants,
            }}
            imagePath={cartImage?.imagePath ?? null}
            fallbackCurrency={settings.currency_code}
          />
        </div>

        {/* CUSTOMER REVIEWS */}
        <ProductReviews
          productSku={product.sku}
          reviews={reviews}
        />

        <div className="product-editorial-note">
          <div className="product-editorial-frame">
            <span className="product-editorial-index">
              01 <span>—</span> THE AVELUNE EDIT
            </span>

            <div className="product-editorial-heading">
              <h2>
                A study in <strong>personal style.</strong>
              </h2>

              <p className="product-editorial-statement">
                Never simply dressed.
              </p>
            </div>

            <div className="product-editorial-divider">
              <span />
            </div>

            <p className="product-editorial-description">
              Distinctive pieces. Thoughtful details.
              An expression entirely your own.
            </p>

            <span className="product-editorial-signature">
              AVELUNE — CONSIDERED PERSONAL STYLE
            </span>
          </div>
        </div>

      </section>

      <Footer settings={settings} />
    </main>
  );
}

/* =========================================================
   PRODUCT LOADING STATE
   No database requests inside the fallback
========================================================= */

function ProductLoading() {
  return (
    <main className="site-shell">
      <AnnouncementBar />

      <section
        className="product-page product-loading"
        aria-busy="true"
        aria-label="Loading product"
      >
        <div className="product-loading-image" />

        <div className="product-loading-copy">
          <span />
          <span />
          <span />
          <span />
        </div>
      </section>
    </main>
  );
}

/* =========================================================
   PRODUCT PAGE
========================================================= */

export default function ProductPage({ params }: ProductPageProps) {
  return (
    <Suspense fallback={<ProductLoading />}>
      <ProductContent params={params} />
    </Suspense>
  );
}
