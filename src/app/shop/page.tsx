
// import { Suspense } from "react";
// import Link from "next/link";
// import type { Metadata } from "next";

// import AnnouncementBar from "@/components/layout/AnnouncementBar";
// import Header from "@/components/layout/Header";
// import Footer from "@/components/layout/Footer";
// import ShopProductCard from "@/components/shop/ShopProductCard";
// import ShopFilters from "@/components/shop/ShopFilters";

// import {
//   getCollections,
//   getShopProducts,
// } from "@/lib/storefront";

// import { getStorefrontSettings } from "@/lib/store-settings";

// export const instant = false;

// export const metadata: Metadata = {
//   title: "Shop | AVELUNE",
//   description:
//     "Explore the AVELUNE collection: considered contemporary fashion shaped by individuality.",
// };

// type ShopPageProps = {
//   searchParams: Promise<{
//     q?: string;
//     collection?: string;
//     sort?: string;
//   }>;
// };

// const allowedSorts = [
//   "featured",
//   "price-asc",
//   "price-desc",
//   "name",
// ] as const;

// type SortOption = (typeof allowedSorts)[number];

// /* =========================================================
//    SHOP CONTENT
// ========================================================= */

// async function ShopContent({ searchParams }: ShopPageProps) {
//   const params = await searchParams;

//   const query = params.q?.trim().slice(0, 100) ?? "";
//   const collectionSlug = params.collection?.trim() ?? "";

//   const sort: SortOption = allowedSorts.includes(
//     params.sort as SortOption,
//   )
//     ? (params.sort as SortOption)
//     : "featured";

//   const [collections, products, settings] = await Promise.all([
//     getCollections(),

//     getShopProducts({
//       collectionSlug: collectionSlug || undefined,
//       searchQuery: query || undefined,
//       sortBy: sort,
//     }),

//     getStorefrontSettings(),
//   ]);

//   const activeCollection = collections.find(
//     (collection) => collection.slug === collectionSlug,
//   );

//   return (
//     <main className="site-shell">
//       <AnnouncementBar />

//       <Header settings={settings} />

//       <section className="shop-page">
//         {/*
//           EDITORIAL SPLIT HERO
//           Reuses an existing collection image.
//         */}
//         <div className="shop-editorial-hero">
//           <div className="shop-editorial-copy">
//             <span className="shop-editorial-eyebrow">
//               THE AVELUNE COLLECTION
//             </span>

//             <h1>
//               Considered pieces.
//               <em> Distinct perspective.</em>
//             </h1>

//             <p>
//               Explore contemporary expressions of individuality,
//               shaped by thoughtful design and an appreciation for detail.
//             </p>

//             <a
//               href="#shop-collection"
//               className="shop-editorial-cta"
//             >
//               <span className="shop-cta-label">
//                 DISCOVER THE COLLECTION
//               </span>

//               <span className="shop-cta-icon" aria-hidden="true">
//                 <svg viewBox="0 0 24 24" fill="none">
//                   <path
//                     d="M4 12H19M12 5L19 12L12 19"
//                     stroke="currentColor"
//                     strokeWidth="1.4"
//                     strokeLinecap="round"
//                     strokeLinejoin="round"
//                   />
//                 </svg>
//               </span>
//             </a>
//           </div>

//           <div
//             className="shop-editorial-visual"
//             style={
//               (activeCollection?.representativeImage ||
//                 collections.find((item) => item.representativeImage)
//                   ?.representativeImage)
//                 ? {
//                     backgroundImage: `url("${
//                       activeCollection?.representativeImage ||
//                       collections.find((item) => item.representativeImage)
//                         ?.representativeImage
//                     }")`,
//                   }
//                 : undefined
//             }
//             role="img"
//             aria-label={
//               activeCollection?.name
//                 ? `${activeCollection.name} collection`
//                 : "AVELUNE collection editorial"
//             }
//           />
//         </div>

//         {/* COLLECTION SIDEBAR + PRODUCT CATALOGUE */}
//         <div
//           className="shop-collection-layout"
//           id="shop-collection"
//         >


//           <aside className="shop-collection-sidebar">
//           <span className="shop-sidebar-eyebrow">
//             SHOP BY COLLECTION
//           </span>

//           <h2>Find your edit.</h2>

//           <p className="shop-sidebar-description">
//             Choose a collection to explore.
//           </p>

//             <h2>Collections</h2>

//             <nav className="shop-collection-nav shop-collection-sidebar-nav">
//               <Link
//                 href="/shop"
//                 className={!collectionSlug ? "active" : ""}
//                 aria-current={!collectionSlug ? "page" : undefined}
//               >
//                 <span>All pieces</span>
//                 <span aria-hidden="true">↗</span>
//               </Link>

//               {collections.map((collection) => {
//                 const params = new URLSearchParams();

//                 if (query) params.set("q", query);
//                 params.set("collection", collection.slug);

//                 if (sort !== "featured") {
//                   params.set("sort", sort);
//                 }

//                 const href = `/shop?${params.toString()}`;
//                 const isActive = collectionSlug === collection.slug;

//                 return (
//                   <Link
//                     key={collection.slug}
//                     href={href}
//                     className={isActive ? "active" : ""}
//                     aria-current={isActive ? "page" : undefined}
//                   >
//                     <span>{collection.name}</span>
//                     <span aria-hidden="true">↗</span>
//                   </Link>
//                 );
//               })}
//             </nav>
//           </aside>

//           <div className="shop-catalogue-main">
//             <ShopFilters
//               collections={collections}
//               collectionSlug={collectionSlug}
//               sort={sort}
//               query={query}
//               resultCount={products.length}
//             />

//             {activeCollection && (
//               <div className="shop-active-collection">
//                 <span>{activeCollection.name}</span>

//                 {activeCollection.description && (
//                   <p>{activeCollection.description}</p>
//                 )}
//               </div>
//             )}

//             {products.length > 0 ? (
//               <div className="shop-product-grid">
//                 {products.map((product, index) => (
//                   <ShopProductCard
//                     key={product.sku}
//                     product={product}
//                     index={index}
//                     fallbackCurrency={settings.currency_code}
//                   />
//                 ))}
//               </div>
//             ) : (
//               <div className="shop-empty-state">
//                 <span className="eyebrow">NOTHING FOUND</span>

//                 <h2>
//                   No pieces match <em>your search.</em>
//                 </h2>

//                 <p>
//                   Try another search or explore the full
//                   {` ${settings.store_name}`} collection.
//                 </p>

//                 <Link href="/shop" className="hero-button">
//                   <span>VIEW ALL PIECES</span>
//                   <span className="hero-button-icon">↗</span>
//                 </Link>
//               </div>
//             )}
//           </div>
//         </div>
//       </section>

//       <Footer settings={settings} />
//     </main>
//   );
// }

// /* =========================================================
//    SHOP LOADING STATE
// ========================================================= */

// async function ShopLoading() {
//   const settings = await getStorefrontSettings();

//   return (
//     <main className="site-shell">
//       <AnnouncementBar />

//       <Header settings={settings} />

//       <section
//         className="shop-page shop-loading"
//         aria-busy="true"
//         aria-label="Loading the collection"
//       >
//         <div className="shop-intro">
//           <span className="eyebrow">
//             THE {settings.store_name.toUpperCase()} COLLECTION
//           </span>

//           <h1>
//             Considered pieces.{" "}
//             <em>Distinct perspective.</em>
//           </h1>

//           <p>Curating the collection...</p>
//         </div>

//         <div className="shop-loading-grid" aria-hidden="true">
//           {Array.from({ length: 4 }).map((_, index) => (
//             <div className="shop-loading-card" key={index}>
//               <div />
//               <span />
//               <span />
//             </div>
//           ))}
//         </div>
//       </section>

//       <Footer settings={settings} />
//     </main>
//   );
// }

// /* =========================================================
//    SHOP PAGE
// ========================================================= */

// export default function ShopPage(props: ShopPageProps) {
//   return (
//     <Suspense fallback={<ShopLoading />}>
//       <ShopContent searchParams={props.searchParams} />
//     </Suspense>
//   );
// }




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

  /*
    HERO IMAGE SELECTION

    Main Shop page:
    Uses one consistent default collection image.

    Selected collection:
    Uses that collection's representative image.

    Missing collection image:
    Falls back to the default image.
  */

  const defaultHeroCollection = collections.find(
    (collection) => collection.representativeImage,
  );

  const heroImage =
    activeCollection?.representativeImage ||
    defaultHeroCollection?.representativeImage;

  const heroImageLabel =
    activeCollection?.representativeImage
      ? `${activeCollection.name} collection`
      : defaultHeroCollection
        ? `${defaultHeroCollection.name} collection`
        : "AVELUNE collection editorial";

  return (
    <main className="site-shell">
      <AnnouncementBar />

      <Header settings={settings} />

      <section className="shop-page">
        {/* EDITORIAL SPLIT HERO */}

        <div className="shop-editorial-hero">
          <div className="shop-editorial-copy">
            <span className="shop-editorial-eyebrow">
              THE AVELUNE COLLECTION
            </span>

            <h1>
              Considered pieces.
              <em> Distinct perspective.</em>
            </h1>

            <p>
              Explore contemporary expressions of individuality,
              shaped by thoughtful design and an appreciation for detail.
            </p>

            <a
              href="#shop-collection"
              className="shop-editorial-cta"
            >
              <span className="shop-cta-label">
                DISCOVER THE COLLECTION
              </span>

              <span className="shop-cta-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none">
                  <path
                    d="M4 12H19M12 5L19 12L12 19"
                    stroke="currentColor"
                    strokeWidth="1.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            </a>
          </div>

          <div
            className="shop-editorial-visual"
            style={
              heroImage
                ? {
                    backgroundImage: `url("${heroImage}")`,
                  }
                : undefined
            }
            role="img"
            aria-label={heroImageLabel}
          />
        </div>

        {/* COLLECTION SIDEBAR + PRODUCT CATALOGUE */}

        <div
          className="shop-collection-layout"
          id="shop-collection"
        >
          <aside className="shop-collection-sidebar">
            <span className="shop-sidebar-eyebrow">
              SHOP BY COLLECTION
            </span>

            <h2>Find your edit.</h2>

            <p className="shop-sidebar-description">
              Choose a collection to explore.
            </p>

            <nav className="shop-collection-nav shop-collection-sidebar-nav">
              <Link
                href="/shop"
                className={!collectionSlug ? "active" : ""}
                aria-current={!collectionSlug ? "page" : undefined}
              >
                <span>All pieces</span>
                <span aria-hidden="true">↗</span>
              </Link>

              {collections.map((collection) => {
                const linkParams = new URLSearchParams();

                if (query) linkParams.set("q", query);

                linkParams.set("collection", collection.slug);

                if (sort !== "featured") {
                  linkParams.set("sort", sort);
                }

                const href = `/shop?${linkParams.toString()}`;
                const isActive = collectionSlug === collection.slug;

                return (
                  <Link
                    key={collection.slug}
                    href={href}
                    className={isActive ? "active" : ""}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <span>{collection.name}</span>
                    <span aria-hidden="true">↗</span>
                  </Link>
                );
              })}
            </nav>
          </aside>

          <div className="shop-catalogue-main">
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
                  No pieces match <em>your search.</em>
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
          </div>
        </div>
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
