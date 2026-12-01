
import Link from "next/link";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

import { moderateReview, deleteReview } from "./actions";

import "./reviews.css";

type ReviewRow = {
  id: number;
  product_sku: string;
  product_name: string;
  product_slug: string;
  customer_name: string;
  customer_email: string;
  rating: number;
  title: string | null;
  review: string;
  is_verified_purchase: boolean;
  status: "pending" | "approved" | "rejected";
  created_at: string | Date;
};

async function approveReviewAction(formData: FormData) {
  "use server";

  const id = Number(formData.get("review_id"));
  await moderateReview(id, "approved");
}

async function rejectReviewAction(formData: FormData) {
  "use server";

  const id = Number(formData.get("review_id"));
  await moderateReview(id, "rejected");
}

async function deleteReviewAction(formData: FormData) {
  "use server";

  const id = Number(formData.get("review_id"));
  await deleteReview(id);
}

function formatDate(value: string | Date) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(value));
}

function ReviewCard({ review }: { review: ReviewRow }) {
  return (
    <article className="review-card">
      <div className="review-card-top">
        <div className="review-product">
          <span className="review-eyebrow">PRODUCT</span>
          <Link href={`/products/${review.product_slug}`}>
            {review.product_name}
          </Link>
          <span className="review-sku">{review.product_sku}</span>
        </div>

        <span className={`review-status review-status-${review.status}`}>
          {review.status}
        </span>
      </div>

      <div
        className="review-rating"
        aria-label={`${review.rating} out of 5 stars`}
      >
        {"★".repeat(review.rating)}
        <span>{"☆".repeat(5 - review.rating)}</span>
      </div>

      {review.title && <h3 className="review-title">{review.title}</h3>}

      <p className="review-message">{review.review}</p>

      <div className="review-customer">
        <div className="review-avatar">
          {review.customer_name.charAt(0).toUpperCase()}
        </div>

        <div className="review-customer-details">
          <strong>{review.customer_name}</strong>
          <span>{review.customer_email}</span>
        </div>

        {review.is_verified_purchase && (
          <span className="review-verified">Verified purchase</span>
        )}
      </div>

      <div className="review-card-bottom">
        <span className="review-date">
          Submitted {formatDate(review.created_at)}
        </span>

        <div className="review-actions">
          {review.status !== "approved" && (
            <form action={approveReviewAction}>
              <input type="hidden" name="review_id" value={review.id} />
              <button
                className="review-button review-button-approve"
                type="submit"
              >
                Approve
              </button>
            </form>
          )}

          {review.status !== "rejected" && (
            <form action={rejectReviewAction}>
              <input type="hidden" name="review_id" value={review.id} />
              <button
                className="review-button review-button-reject"
                type="submit"
              >
                Reject
              </button>
            </form>
          )}

          <form action={deleteReviewAction}>
            <input type="hidden" name="review_id" value={review.id} />
            <button
              className="review-button review-button-delete"
              type="submit"
            >
              Delete
            </button>
          </form>
        </div>
      </div>
    </article>
  );
}

export default async function ReviewsPage() {
  await requireAdmin();

  const reviews = (await sql`
    SELECT
      r.id,
      r.product_sku,
      r.customer_name,
      r.customer_email,
      r.rating,
      r.title,
      r.review,
      r.is_verified_purchase,
      r.status,
      r.created_at,
      p.name AS product_name,
      p.slug AS product_slug
    FROM public.product_reviews AS r
    INNER JOIN public.products AS p
      ON p.sku = r.product_sku
    ORDER BY
      CASE r.status
        WHEN 'pending' THEN 1
        WHEN 'approved' THEN 2
        WHEN 'rejected' THEN 3
        ELSE 4
      END,
      r.created_at DESC
  `) as ReviewRow[];

  const pending = reviews.filter((review) => review.status === "pending");
  const approved = reviews.filter((review) => review.status === "approved");
  const rejected = reviews.filter((review) => review.status === "rejected");

  return (
    <main className="admin-reviews-page">
      <header className="reviews-page-header">
        <div>
          <span className="reviews-overline">CUSTOMER EXPERIENCE</span>
          <h1>Reviews</h1>
          <p>
            Review customer feedback, moderate submissions and manage what
            appears across your storefront.
          </p>
        </div>

        <div className="reviews-total">
          <strong>{reviews.length}</strong>
          <span>Total submissions</span>
        </div>
      </header>

      <section className="reviews-stats" aria-label="Review summary">
        <Link
          href="#pending-reviews"
          className="review-stat review-stat-link review-stat-pending"
          aria-label={`View ${pending.length} pending reviews`}
        >
          <span>Awaiting review</span>
          <strong>{pending.length}</strong>
          <small>
            Pending moderation
            <span className="review-stat-arrow" aria-hidden="true">↗</span>
          </small>
        </Link>

        <Link
          href="#approved-reviews"
          className="review-stat review-stat-link review-stat-approved"
          aria-label={`View ${approved.length} approved reviews`}
        >
          <span>Published</span>
          <strong>{approved.length}</strong>
          <small>
            Visible to customers
            <span className="review-stat-arrow" aria-hidden="true">↗</span>
          </small>
        </Link>

        <Link
          href="#rejected-reviews"
          className="review-stat review-stat-link review-stat-rejected"
          aria-label={`View ${rejected.length} rejected reviews`}
        >
          <span>Not approved</span>
          <strong>{rejected.length}</strong>
          <small>
            Rejected submissions
            <span className="review-stat-arrow" aria-hidden="true">↗</span>
          </small>
        </Link>
      </section>

      <section
        className="reviews-section"
        id="pending-reviews"
        aria-labelledby="pending-reviews-heading"
      >
        <div className="reviews-section-heading">
          <div>
            <h2 id="pending-reviews-heading">Pending reviews</h2>
            <p>These submissions are not visible on the storefront.</p>
          </div>
          <span className="reviews-count">{pending.length}</span>
        </div>

        {pending.length ? (
          <div className="reviews-grid">
            {pending.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
        ) : (
          <div className="reviews-empty">
            <span className="reviews-empty-mark">✓</span>
            <h3>You&apos;re all caught up</h3>
            <p>There are no customer reviews waiting for moderation.</p>
          </div>
        )}
      </section>

      <section
        className="reviews-section"
        id="approved-reviews"
        aria-labelledby="approved-reviews-heading"
      >
        <div className="reviews-section-heading">
          <div>
            <h2 id="approved-reviews-heading">Approved reviews</h2>
            <p>These reviews are eligible to appear on your storefront.</p>
          </div>
          <span className="reviews-count">{approved.length}</span>
        </div>

        {approved.length ? (
          <div className="reviews-grid">
            {approved.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
        ) : (
          <div className="reviews-empty">
            <h3>No published reviews yet</h3>
            <p>Approved customer feedback will appear here.</p>
          </div>
        )}
      </section>

      <section
        className="reviews-section"
        id="rejected-reviews"
        aria-labelledby="rejected-reviews-heading"
      >
        <div className="reviews-section-heading">
          <div>
            <h2 id="rejected-reviews-heading">Rejected reviews</h2>
            <p>Submissions that have not been approved for publication.</p>
          </div>
          <span className="reviews-count">{rejected.length}</span>
        </div>

        {rejected.length ? (
          <div className="reviews-grid">
            {rejected.map((review) => (
              <ReviewCard key={review.id} review={review} />
            ))}
          </div>
        ) : (
          <div className="reviews-empty">
            <h3>No rejected reviews</h3>
            <p>Rejected submissions will be listed here.</p>
          </div>
        )}
      </section>
    </main>
  );
}
