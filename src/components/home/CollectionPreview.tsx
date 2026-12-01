
import Image from "next/image";
import Link from "next/link";
import { getCollections } from "@/lib/storefront";

export default async function CollectionPreview() {
  const collections = await getCollections();

  return (
    <section className="collection-section" id="collections">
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
          <p>
            A curated expression of modern individuality.
            Discover the pieces that speak without saying a word.
          </p>

          <Link href="/shop" className="text-link">
            EXPLORE ALL PIECES <span>↗</span>
          </Link>
        </div>
      </div>

      <div className="collection-grid">
        {collections.map((collection, index) => {
          const number = String(index + 1).padStart(2, "0");

          return (
            <Link
              href={`/shop?collection=${encodeURIComponent(collection.slug)}`}
              className={`collection-card ${
                index % 3 === 1 ? "collection-card-offset" : ""
              }`}
              key={collection.slug}
            >
              <div className="collection-image">
                {collection.representativeImage && (
                  <Image
                    src={collection.representativeImage}
                    alt={
                      collection.representativeAlt ||
                      `${collection.name} — AVELUNE collection`
                    }
                    fill
                    sizes="(max-width: 480px) 100vw, (max-width: 760px) 50vw, 33vw"
                    className="collection-photograph"
                  />
                )}

                <div className="collection-image-shade" />

                <span className="collection-number">
                  {number}
                </span>

                <span className="collection-arrow" aria-hidden="true">
                  ↗
                </span>

              </div>

              <div className="collection-card-copy">
                <div>
                  <span className="collection-card-index">
                    COLLECTION {number}
                  </span>

                  <h3>{collection.name}</h3>

                  <p>
                    {collection.description ||
                      "Discover the pieces that define this collection."}
                  </p>
                </div>

                <span className="collection-card-link" aria-hidden="true">
                  ↗
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
