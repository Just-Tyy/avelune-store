
import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";

import AnnouncementBar from "@/components/layout/AnnouncementBar";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ShopProductCard from "@/components/shop/ShopProductCard";
import ShopFilters from "@/components/shop/ShopFilters";

import {
  getCollections,
  getShopProducts,
} from "@/lib/storefront";

import { getStorefrontSettings } from "@/lib/store-settings";

export const instant = false;

export const metadata: Metadata = {
  title: "Shop | AVELUNE",
  description:
    "Explore the AVELUNE collection: considered contemporary fashion shaped by individuality.",
};

type ShopPageProps = {
  searchParams: Promise<{
    q?: string;
    collection?: string;
    sort?: string;
  }>;
};

const allowedSorts = [
  "featured",
  "price-asc",
  "price-desc",
  "name",
] as const;

type SortOption = (typeof allowedSorts)[number];

/* =========================================================
   SHOP CONTENT
========================================================= */

async function ShopContent({ searchParams }: ShopPageProps) {
  const params = await searchParams;

  const query = params.q?.trim().slice(0, 100) ?? "";
  const collectionSlug = params.collection?.trim() ?? "";

  const sort: SortOption = allowedSorts.includes(
    params.sort as SortOption,
  )
    ? (params.sort as SortOption)
    : "featured";

  const [collections, products, settings] = await Promise.all([
    getCollections(),

    getShopProducts({
      collectionSlug: collectionSlug || undefined,
      searchQuery: query || undefined,
      sortBy: sort,
    }),

    getStorefrontSettings(),
  ]);

  const activeCollection = collections.find(
    (collection) => collection.slug === collectionSlug,
  );

  return (
    <main className="site-shell">
      <AnnouncementBar />

      <Header settings={settings} />

      <section className="shop-page">
        <div className="shop-intro">
          <h1>
            Considered pieces.{" "}
            <em>Distinct perspective.</em>
          </h1>

          <p>
            Explore contemporary expressions of individuality,
            shaped by thoughtful design and an appreciation for detail.
          </p>
        </div>

        <ShopFilters
          collections={collections}
          collectionSlug={collectionSlug}
          sort={sort}
          query={query}
          resultCount={products.length}
        />

        {activeCollection && (
          <div className="shop-active-collection">
            <span>{activeCollection.name}</span>

            {activeCollection.description && (
              <p>{activeCollection.description}</p>
            )}
          </div>
        )}

        {products.length > 0 ? (
          <div className="shop-product-grid">
            {products.map((product, index) => (
              <ShopProductCard
                key={product.sku}
                product={product}
                index={index}
                fallbackCurrency={settings.currency_code}
              />
            ))}
          </div>
        ) : (
          <div className="shop-empty-state">
            <span className="eyebrow">NOTHING FOUND</span>

            <h2>
              No pieces match{" "}
              <em>your search.</em>
            </h2>

            <p>
              Try another search or explore the full
              {` ${settings.store_name}`} collection.
            </p>

            <Link href="/shop" className="hero-button">
              <span>VIEW ALL PIECES</span>
              <span className="hero-button-icon">↗</span>
            </Link>
          </div>
        )}
      </section>

      <Footer settings={settings} />
    </main>
  );
}

/* =========================================================
   SHOP LOADING STATE
========================================================= */

async function ShopLoading() {
  const settings = await getStorefrontSettings();

  return (
    <main className="site-shell">
      <AnnouncementBar />

      <Header settings={settings} />

      <section
        className="shop-page shop-loading"
        aria-busy="true"
        aria-label="Loading the collection"
      >
        <div className="shop-intro">
          <span className="eyebrow">
            THE {settings.store_name.toUpperCase()} COLLECTION
          </span>

          <h1>
            Considered pieces.{" "}
            <em>Distinct perspective.</em>
          </h1>

          <p>Curating the collection...</p>
        </div>

        <div className="shop-loading-grid" aria-hidden="true">
          {Array.from({ length: 4 }).map((_, index) => (
            <div className="shop-loading-card" key={index}>
              <div />
              <span />
              <span />
            </div>
          ))}
        </div>
      </section>

      <Footer settings={settings} />
    </main>
  );
}

/* =========================================================
   SHOP PAGE
========================================================= */

export default function ShopPage(props: ShopPageProps) {
  return (
    <Suspense fallback={<ShopLoading />}>
      <ShopContent searchParams={props.searchParams} />
    </Suspense>
  );
}
