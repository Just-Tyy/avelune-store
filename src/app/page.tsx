
import { Suspense } from "react";

import AnnouncementBar from "@/components/layout/AnnouncementBar";
import {
  getStoreExchangeRates,
} from "@/lib/exchange-rate";
import {
  getCustomerCurrencyContext,
} from "@/lib/store-currency";
import Header from "@/components/layout/Header";
import Hero from "@/components/home/Hero";
import BrandStatement from "@/components/home/BrandStatement";
import CollectionPreview from "@/components/home/CollectionPreview";
import ServiceStrip from "@/components/home/ServiceStrip";
import CustomerReviews from "@/components/home/CustomerReviews";
import Footer from "@/components/layout/Footer";

import { getStorefrontSettings } from "@/lib/store-settings";

import "@/components/home/customer-reviews.css";

export const instant = false;

function CollectionLoading() {
  return (
    <section
      className="collection-section"
      id="collections"
      aria-label="Loading collections"
      aria-busy="true"
    >
      <div className="collection-heading">
        <div>
          <span className="eyebrow">A CLOSER LOOK</span>
          <h2>
            Pieces with
            <br />
            <em>perspective.</em>
          </h2>
        </div>

        <div className="collection-heading-aside">
          <p>Discovering the AVELUNE collections...</p>
        </div>
      </div>
    </section>
  );
}

export default async function HomePage() {
  const [settings, exchangeRates, currencyContext] =
    await Promise.all([
      getStorefrontSettings(),
      getStoreExchangeRates(),
      getCustomerCurrencyContext(),
    ]);

  return (
    <main id="top" className="site-shell">
      <AnnouncementBar />

      <Header
        settings={settings}
        exchangeRates={exchangeRates}
        displayCurrency={currencyContext.displayCurrency}
      />

      <Hero />

      <BrandStatement />

      <Suspense fallback={<CollectionLoading />}>
        <CollectionPreview />
      </Suspense>

      <ServiceStrip />

      {/* APPROVED CUSTOMER REVIEWS */}
      <Suspense fallback={null}>
        <CustomerReviews />
      </Suspense>

      <Footer settings={settings} />
    </main>
  );
}
