
import Link from "next/link";

import { getFeaturedApprovedReviews } from "@/lib/product-reviews";

import "./customer-reviews.css";

export default async function CustomerReviews() {
  const reviews = await getFeaturedApprovedReviews(6);

  if (reviews.length === 0) {
    return null;
  }

  return (
    <section className="avelune-home-reviews">
      <div className="avelune-home-reviews-inner">
        <div className="avelune-home-reviews-heading">
          <div>
            <span className="avelune-home-reviews-overline">
              THE AVELUNE EXPERIENCE
            </span>

            <h2>Considered by You.</h2>

            <p>
              A closer look at the pieces, details and experiences
              our customers appreciate.
            </p>
          </div>

          <span className="avelune-home-reviews-note">
            CUSTOMER NOTES
          </span>
        </div>

        <div className="avelune-home-reviews-grid">
          {reviews.map((item) => (
            <article
              className="avelune-home-review-card"
              key={item.id}
            >
              <div className="avelune-home-review-stars">
                {"★".repeat(item.rating)}
                <span>{"☆".repeat(5 - item.rating)}</span>
              </div>

              {item.title && (
                <h3>{item.title}</h3>
              )}

              <p className="avelune-home-review-copy">
                “{item.review}”
              </p>

              <div className="avelune-home-review-footer">
                <div>
                  <strong>{item.customerName}</strong>

                  {item.isVerifiedPurchase && (
                    <span className="avelune-home-review-verified">
                      Verified purchase
                    </span>
                  )}
                </div>

                <Link href={`/products/${item.productSlug}#customer-reviews`}>
                  {item.productName}
                  <span aria-hidden="true"> ↗</span>
                </Link>
              </div>
            </article>
          ))}
        </div>

        <div className="avelune-home-reviews-bottom">
          <span>REAL EXPERIENCES. THOUGHTFULLY SHARED.</span>
        </div>
      </div>
    </section>
  );
}
