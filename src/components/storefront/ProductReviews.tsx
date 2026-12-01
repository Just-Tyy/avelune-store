
"use client";

import { useState, type FormEvent } from "react";

import type { ProductReview } from "@/lib/product-reviews";

type ProductReviewsProps = {
  productSku: string;
  reviews: ProductReview[];
};

export default function ProductReviews({
  productSku,
  reviews,
}: ProductReviewsProps) {
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [rating, setRating] = useState(0);
  const [title, setTitle] = useState("");
  const [review, setReview] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const averageRating =
    reviews.length > 0
      ? reviews.reduce((total, item) => total + item.rating, 0) /
        reviews.length
      : 0;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (rating < 1 || rating > 5) {
      setError("Please select a star rating.");
      return;
    }

    setSubmitting(true);

    try {
      const response = await fetch("/api/reviews", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          productSku,
          customerName,
          customerEmail,
          rating,
          title,
          review,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Unable to submit your review.");
        return;
      }

      setSuccess(
        data.message ||
          "Thank you. Your review has been submitted for approval."
      );

      setCustomerName("");
      setCustomerEmail("");
      setRating(0);
      setTitle("");
      setReview("");
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="avelune-reviews" id="customer-reviews">
      <div className="avelune-reviews-heading">
        <div className="avelune-reviews-heading-copy">
          <span className="avelune-reviews-overline">
            THE AVELUNE EXPERIENCE
          </span>

          <h2>Words from our customers.</h2>

          <p>
            Thoughtful feedback from customers who have made this
            piece part of their wardrobe.
          </p>
        </div>

        {reviews.length > 0 && (
          <div className="avelune-reviews-summary">
            <strong>{averageRating.toFixed(1)}</strong>

            <div>
              <span
                className="avelune-review-summary-stars"
                aria-label={`${averageRating.toFixed(1)} out of 5 stars`}
              >
                {"★".repeat(Math.round(averageRating))}
                <span>
                  {"☆".repeat(5 - Math.round(averageRating))}
                </span>
              </span>

              <small>
                Based on {reviews.length}{" "}
                {reviews.length === 1 ? "review" : "reviews"}
              </small>
            </div>
          </div>
        )}
      </div>

      <div className="avelune-reviews-layout">
        <div className="avelune-reviews-list">
          {reviews.length > 0 ? (
            reviews.map((item) => (
              <article className="avelune-review-item" key={item.id}>
                <div className="avelune-review-item-top">
                  <span
                    className="avelune-review-stars"
                    aria-label={`${item.rating} out of 5 stars`}
                  >
                    {"★".repeat(item.rating)}
                    <span>{"☆".repeat(5 - item.rating)}</span>
                  </span>

                  <time dateTime={item.createdAt}>
                    {new Intl.DateTimeFormat("en", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    }).format(new Date(item.createdAt))}
                  </time>
                </div>

                {item.title && (
                  <h3 className="avelune-review-title">{item.title}</h3>
                )}

                <p className="avelune-review-copy">{item.review}</p>

                <div className="avelune-review-author">
                  <span className="avelune-review-author-mark">
                    {item.customerName.charAt(0).toUpperCase()}
                  </span>

                  <div>
                    <strong>{item.customerName}</strong>

                    {item.isVerifiedPurchase && (
                      <span className="avelune-review-verified">
                        <span aria-hidden="true">✓</span>
                        Verified purchase
                      </span>
                    )}
                  </div>
                </div>
              </article>
            ))
          ) : (
            <div className="avelune-reviews-empty">
              <span className="avelune-reviews-empty-stars">★★★★★</span>

              <h3>Every experience begins somewhere.</h3>

              <p>
                Be the first to share your thoughts on this piece.
                Your feedback helps others make thoughtful choices.
              </p>
            </div>
          )}
        </div>

        <aside className="avelune-review-form-panel">
          <div className="avelune-review-form-heading">
            <span className="avelune-reviews-overline">
              SHARE YOUR EXPERIENCE
            </span>

            <h3>Write a Review</h3>

            <p className="avelune-review-form-intro">
              Tell us what you think about this piece. Your feedback
              is always appreciated.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="avelune-review-form">
            <div className="avelune-review-rating-field">
              <label>Your Rating</label>

              <div
                className="avelune-review-rating-picker"
                role="group"
                aria-label="Choose your rating"
              >
                {[1, 2, 3, 4, 5].map((value) => (
                  <button
                    key={value}
                    type="button"
                    className={value <= rating ? "is-selected" : ""}
                    onClick={() => setRating(value)}
                    aria-label={`${value} ${
                      value === 1 ? "star" : "stars"
                    }`}
                    aria-pressed={rating === value}
                  >
                    ★
                  </button>
                ))}
              </div>

              <span className="avelune-review-rating-hint">
                {rating === 0
                  ? "Select a rating to get started"
                  : `${rating} out of 5 stars selected`}
              </span>
            </div>

            <div className="avelune-review-field">
              <label htmlFor="review-customer-name">
                Your Name
              </label>

              <input
                id="review-customer-name"
                type="text"
                value={customerName}
                onChange={(event) => setCustomerName(event.target.value)}
                maxLength={80}
                placeholder="Enter your name"
                autoComplete="name"
                required
              />
            </div>

            <div className="avelune-review-field">
              <label htmlFor="review-customer-email">
                Email Address
              </label>

              <input
                id="review-customer-email"
                type="email"
                value={customerEmail}
                onChange={(event) => setCustomerEmail(event.target.value)}
                maxLength={254}
                placeholder="you@example.com"
                autoComplete="email"
                required
              />

              <small className="avelune-review-field-note">
                Used to verify purchases. Your email will never be
                displayed publicly.
              </small>
            </div>

            <div className="avelune-review-field">
              <label htmlFor="review-title">
                Review Title <span>Optional</span>
              </label>

              <input
                id="review-title"
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={120}
                placeholder="Give your review a title"
              />
            </div>

            <div className="avelune-review-field">
              <label htmlFor="review-message">
                Your Review
              </label>

              <textarea
                id="review-message"
                value={review}
                onChange={(event) => setReview(event.target.value)}
                minLength={10}
                maxLength={2000}
                rows={5}
                placeholder="Share your experience with this piece..."
                required
              />

              <small className="avelune-review-character-count">
                <span>{review.length}</span> / 2,000 characters
              </small>
            </div>

            {error && (
              <p
                className="avelune-review-feedback is-error"
                role="alert"
              >
                {error}
              </p>
            )}

            {success && (
              <p
                className="avelune-review-feedback is-success"
                role="status"
              >
                {success}
              </p>
            )}

            <button
              type="submit"
              className="avelune-review-submit"
              disabled={submitting}
            >
              <span>
                {submitting ? "Submitting your review" : "Submit Review"}
              </span>

              <span className="avelune-review-submit-arrow" aria-hidden="true">
                →
              </span>
            </button>

            <div className="avelune-review-moderation">
              <span className="avelune-review-moderation-mark" aria-hidden="true">
                ✓
              </span>

              <p>
                Every review is thoughtfully checked before appearing
                publicly.
              </p>
            </div>
          </form>
        </aside>
      </div>
    </section>
  );
}
