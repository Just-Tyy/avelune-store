
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";

import { useCart } from "@/components/cart/CartProvider";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

import type { StorefrontSettings } from "@/lib/store-settings";
import type { StoreExchangeRate } from "@/lib/exchange-rate";

type CartPageContentProps = {
  settings: StorefrontSettings;
  exchangeRate: StoreExchangeRate;
};

type CheckoutAddress = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
};

const initialAddress: CheckoutAddress = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "Nigeria",
};

function formatPrice(price: number, currency: string) {
  try {
    return new Intl.NumberFormat("en-NG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(price);
  } catch {
    return `${currency} ${price.toFixed(2)}`;
  }
}

function roundMoney(amount: number) {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

function convertCartPrice(
  amount: number,
  currency: string,
  exchangeRate: StoreExchangeRate
): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Invalid cart item price.");
  }

  const sourceCurrency = currency.trim().toUpperCase();

  if (sourceCurrency === exchangeRate.quoteCurrency) {
    return roundMoney(amount);
  }

  if (
    sourceCurrency === exchangeRate.baseCurrency &&
    exchangeRate.quoteCurrency === "NGN"
  ) {
    return roundMoney(amount * exchangeRate.effectiveRate);
  }

  throw new Error(`Unsupported cart currency: ${sourceCurrency}`);
}

export default function CartPageContent({
  settings,
  exchangeRate,
}: CartPageContentProps) {
  const {
    items,
    itemCount,
    isLoaded,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();

  const [address, setAddress] =
    useState<CheckoutAddress>(initialAddress);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");
  const [paymentMessage, setPaymentMessage] = useState("");
  const [paymentVerified, setPaymentVerified] = useState(false);

  const currency = exchangeRate.quoteCurrency;

  const convertedItems = items.map((item) => {
    const sourceCurrency = (item.currency || "USD").toUpperCase();
    const sourceLineTotal = Number(item.unitPrice) * item.quantity;

    return {
      ...item,
      sourceCurrency,
      sourceLineTotal,
      convertedLineTotal: convertCartPrice(
        sourceLineTotal,
        sourceCurrency,
        exchangeRate
      ),
    };
  });

  const convertedSubtotal = roundMoney(
    convertedItems.reduce(
      (total, item) => total + item.convertedLineTotal,
      0
    )
  );

  // Verify payment when Monnify redirects the customer back.
  useEffect(() => {
    let cancelled = false;
    let messageFrame: number | undefined;

    function showPaymentMessage(message: string) {
      if (messageFrame !== undefined) {
        cancelAnimationFrame(messageFrame);
      }

      messageFrame = requestAnimationFrame(() => {
        if (!cancelled) {
          setPaymentMessage(message);
        }
      });
    }

    const params = new URLSearchParams(window.location.search);
    const payment = params.get("payment");
    const orderNumber = params.get("order");

    if (payment === "success" && orderNumber) {
      showPaymentMessage(
        "We're verifying your payment and order."
      );

      fetch(
        `/api/checkout/status?order=${encodeURIComponent(orderNumber)}`,
        { cache: "no-store" }
      )
        .then(async (response) => {
          if (!response.ok) {
            throw new Error("Unable to verify payment status.");
          }

          return response.json();
        })
        .then((result) => {
          if (cancelled) return;

          if (result.paid) {
            clearCart();
            setPaymentVerified(true);
            showPaymentMessage(
              `Your payment has been verified. Order ${orderNumber} is confirmed.`
            );
          } else {
            showPaymentMessage(
              "Your payment has not been confirmed yet. Please allow a little time for verification."
            );
          }
        })
        .catch(() => {
          if (cancelled) return;

          showPaymentMessage(
            "We received your payment return, but could not verify the order status. Please contact support before trying to pay again."
          );
        });

      return () => {
        cancelled = true;

        if (messageFrame !== undefined) {
          cancelAnimationFrame(messageFrame);
        }
      };
    }

    if (payment === "pending") {
      showPaymentMessage(
        "Your payment is still being confirmed. Please check again shortly."
      );
    }

    if (payment === "unverified") {
      showPaymentMessage(
        "We could not verify the payment return. Please contact support before attempting another payment."
      );
    }

    return () => {
      cancelled = true;

      if (messageFrame !== undefined) {
        cancelAnimationFrame(messageFrame);
      }
    };
  }, [clearCart]);

  function updateAddress(
    field: keyof CheckoutAddress,
    value: string
  ) {
    setAddress((current) => ({
      ...current,
      [field]: value,
    }));
  }

  async function handleCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!items.length) {
      setCheckoutError("Your shopping bag is empty.");
      return;
    }

    setCheckoutError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/checkout/initialize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
          address,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.checkoutUrl) {
        throw new Error(
          result.error || "We couldn't start checkout. Please try again."
        );
      }

      window.location.assign(result.checkoutUrl);
    } catch (error) {
      setCheckoutError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );

      setIsSubmitting(false);
    }
  }

  if (!isLoaded) {
    return (
      <main className="site-shell">
        <Header settings={settings} />

        <div className="cart-loading">
          <span>{settings.store_name}</span>
          <p>Preparing your shopping cart...</p>
        </div>

        <Footer settings={settings} />
      </main>
    );
  }

  if (paymentVerified) {
    return (
      <main className="site-shell">
        <Header settings={settings} />

        <section className="cart-page">
          <div className="cart-payment-confirmation">
            <span className="cart-eyebrow">ORDER CONFIRMED</span>

            <h1>Thank you for choosing {settings.store_name}.</h1>

            <p>{paymentMessage}</p>

            <Link
              href="/shop"
              className="cart-continue-button"
            >
              CONTINUE EXPLORING
            </Link>
          </div>
        </section>

        <Footer settings={settings} />
      </main>
    );
  }

  return (
    <main className="site-shell">
      <Header settings={settings} />

      <section className="cart-page">
        <div className="cart-page-heading">
          <div>
            <span className="cart-eyebrow">YOUR SELECTION</span>

            <h1>Shopping Cart</h1>

            <p>
              Review your selection and complete your order.
            </p>
          </div>

          <span className="cart-page-count">
            {String(itemCount).padStart(2, "0")} ITEMS
          </span>
        </div>

        {paymentMessage && (
          <div className="cart-payment-message" role="status">
            {paymentMessage}
          </div>
        )}

        {items.length === 0 ? (
          <div className="cart-empty">
            <span className="cart-empty-index">
              {settings.store_name} / YOUR BAG
            </span>

            <h2>Your bag is waiting.</h2>

            <p>
              Discover considered pieces designed to become
              part of your individual expression.
            </p>

            <Link
              href="/shop"
              className="cart-continue-button"
            >
              DISCOVER THE COLLECTION
            </Link>
          </div>
        ) : (
          <form
            className="cart-checkout-form"
            onSubmit={handleCheckout}
          >
            <div className="cart-page-layout">
              <div className="cart-items-section">
                <div className="cart-items-heading">
                  <span>YOUR ITEMS</span>
                  <span>{items.length} PRODUCTS</span>
                </div>

                <div className="cart-page-items">
                  {convertedItems.map((item) => (
                    <article
                      className="cart-page-item"
                      key={item.variantId}
                    >
                      <Link
                        href={`/product/${item.slug}`}
                        className="cart-page-item-image"
                        aria-label={`View ${item.name}`}
                      >
                        {item.imagePath ? (
                          <Image
                            src={item.imagePath}
                            alt={item.name}
                            width={500}
                            height={650}
                            sizes="(max-width: 640px) 35vw, 180px"
                          />
                        ) : (
                          <div className="cart-image-placeholder">
                            {settings.store_name}
                          </div>
                        )}
                      </Link>

                      <div className="cart-page-item-details">
                        <div className="cart-item-topline">
                          <span>{item.collectionName}</span>

                          <button
                            type="button"
                            className="cart-remove-button"
                            onClick={() => removeItem(item.variantId)}
                            aria-label={`Remove ${item.name} from your bag`}
                          >
                            REMOVE
                          </button>
                        </div>

                        <Link
                          href={`/product/${item.slug}`}
                          className="cart-page-item-name"
                        >
                          {item.name}
                        </Link>

                        <div className="cart-page-item-variants">
                          {item.size && (
                            <span>Size: {item.size}</span>
                          )}

                          {item.color && (
                            <span>Colour: {item.color}</span>
                          )}

                          <span>Ref. {item.productSku}</span>
                        </div>

                        <div className="cart-page-item-bottom">
                          <div
                            className="cart-quantity-control"
                            aria-label={`Quantity for ${item.name}`}
                          >
                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(
                                  item.variantId,
                                  item.quantity - 1
                                )
                              }
                              disabled={item.quantity <= 1}
                              aria-label="Decrease quantity"
                            >
                              −
                            </button>

                            <span>{item.quantity}</span>

                            <button
                              type="button"
                              onClick={() =>
                                updateQuantity(
                                  item.variantId,
                                  item.quantity + 1
                                )
                              }
                              disabled={
                                item.quantity >= item.availableQuantity
                              }
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                          </div>

                          <span className="cart-page-item-price">
                            {formatPrice(
                              item.convertedLineTotal,
                              currency
                            )}
                          </span>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>

                <Link
                  href="/shop"
                  className="cart-back-to-shop"
                >
                  ← CONTINUE EXPLORING
                </Link>

                {/* CONTACT INFORMATION */}

                <section className="cart-checkout-section">
                  <div className="cart-checkout-section-heading">
                    <span>01</span>
                    <div>
                      <h2>Contact information</h2>
                      <p>
                        Your details for order updates and delivery.
                      </p>
                    </div>
                  </div>

                  <div className="cart-checkout-fields">
                    <label className="cart-checkout-field">
                      <span>First name *</span>
                      <input
                        type="text"
                        name="firstName"
                        autoComplete="given-name"
                        required
                        value={address.firstName}
                        onChange={(event) =>
                          updateAddress("firstName", event.target.value)
                        }
                      />
                    </label>

                    <label className="cart-checkout-field">
                      <span>Last name *</span>
                      <input
                        type="text"
                        name="lastName"
                        autoComplete="family-name"
                        required
                        value={address.lastName}
                        onChange={(event) =>
                          updateAddress("lastName", event.target.value)
                        }
                      />
                    </label>

                    <label className="cart-checkout-field">
                      <span>Email address *</span>
                      <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        required
                        value={address.email}
                        onChange={(event) =>
                          updateAddress("email", event.target.value)
                        }
                      />
                    </label>

                    <label className="cart-checkout-field">
                      <span>Phone number *</span>
                      <input
                        type="tel"
                        name="phone"
                        autoComplete="tel"
                        required
                        value={address.phone}
                        onChange={(event) =>
                          updateAddress("phone", event.target.value)
                        }
                      />
                    </label>
                  </div>
                </section>

                {/* DELIVERY ADDRESS */}

                <section className="cart-checkout-section">
                  <div className="cart-checkout-section-heading">
                    <span>02</span>
                    <div>
                      <h2>Delivery address</h2>
                      <p>
                        Where your selected pieces should be delivered.
                      </p>
                    </div>
                  </div>

                  <div className="cart-checkout-fields">
                    <label className="cart-checkout-field cart-field-full">
                      <span>Address line 1 *</span>
                      <input
                        type="text"
                        name="addressLine1"
                        autoComplete="address-line1"
                        required
                        value={address.addressLine1}
                        onChange={(event) =>
                          updateAddress("addressLine1", event.target.value)
                        }
                      />
                    </label>

                    <label className="cart-checkout-field cart-field-full">
                      <span>Address line 2</span>
                      <input
                        type="text"
                        name="addressLine2"
                        autoComplete="address-line2"
                        value={address.addressLine2}
                        onChange={(event) =>
                          updateAddress("addressLine2", event.target.value)
                        }
                      />
                    </label>

                    <label className="cart-checkout-field">
                      <span>City *</span>
                      <input
                        type="text"
                        name="city"
                        autoComplete="address-level2"
                        required
                        value={address.city}
                        onChange={(event) =>
                          updateAddress("city", event.target.value)
                        }
                      />
                    </label>

                    <label className="cart-checkout-field">
                      <span>State *</span>
                      <input
                        type="text"
                        name="state"
                        autoComplete="address-level1"
                        required
                        value={address.state}
                        onChange={(event) =>
                          updateAddress("state", event.target.value)
                        }
                      />
                    </label>

                    <label className="cart-checkout-field">
                      <span>Postal code</span>
                      <input
                        type="text"
                        name="postalCode"
                        autoComplete="postal-code"
                        value={address.postalCode}
                        onChange={(event) =>
                          updateAddress("postalCode", event.target.value)
                        }
                      />
                    </label>

                    <label className="cart-checkout-field">
                      <span>Country *</span>
                      <input
                        type="text"
                        name="country"
                        autoComplete="country-name"
                        required
                        value={address.country}
                        onChange={(event) =>
                          updateAddress("country", event.target.value)
                        }
                      />
                    </label>
                  </div>
                </section>

                {/* PAYMENT */}

                <section className="cart-checkout-section cart-payment-section">
                  <div className="cart-checkout-section-heading">
                    <span>03</span>
                    <div>
                      <h2>Payment</h2>
                      <p>
                        Secure payment powered by Monnify.
                      </p>
                    </div>
                  </div>

                  <div className="cart-payment-option">
                    <span className="cart-payment-radio" />

                    <div>
                      <strong>Pay online</strong>
                      <p>
                        Card, bank transfer and other available payment
                        methods.
                      </p>
                    </div>

                    <span className="cart-payment-provider">
                      MONNIFY
                    </span>
                  </div>

                  <p className="cart-payment-footnote">
                    You&apos;ll be redirected to Monnify to complete your
                    payment. This store is currently using sandbox testing.
                  </p>
                </section>
              </div>

              {/* ORDER SUMMARY */}

              <aside className="cart-order-summary">
                <span className="cart-summary-eyebrow">
                  YOUR ORDER
                </span>

                <h2>Order Summary</h2>

                <div className="cart-summary-line">
                  <span>Items ({itemCount})</span>
                  <span>
                    {formatPrice(convertedSubtotal, currency)}
                  </span>
                </div>

                <div className="cart-summary-line">
                  <span>Delivery</span>
                  <span>Confirmed before fulfilment</span>
                </div>

                <div className="cart-summary-divider" />

                <div className="cart-summary-total">
                  <span>SUBTOTAL</span>
                  <strong>
                    {formatPrice(convertedSubtotal, currency)}
                  </strong>
                </div>

                <div className="cart-checkout-currency">
                  <span className="cart-eyebrow">
                    CURRENCY CONVERSION
                  </span>

                  <div className="cart-currency-line">
                    <span>CBN reference rate</span>
                    <strong>
                      {formatPrice(
                        exchangeRate.referenceRate,
                        currency
                      )}{" "}
                      / {exchangeRate.baseCurrency}
                    </strong>
                  </div>

                  <div className="cart-currency-line">
                    <span>AVELUNE pricing buffer</span>
                    <strong>{exchangeRate.bufferPercent}%</strong>
                  </div>

                  <div className="cart-currency-effective">
                    <span>APPLIED EXCHANGE RATE</span>
                    <strong>
                      {formatPrice(exchangeRate.effectiveRate, currency)}{" "}
                      / {exchangeRate.baseCurrency}
                    </strong>
                  </div>

                  <p>
                    The {exchangeRate.bufferPercent}% pricing buffer is
                    already included in the applied exchange rate. It is
                    not a separate checkout fee.
                  </p>
                </div>

                <p className="cart-summary-note">
                  Delivery costs and applicable taxes will be confirmed
                  before fulfilment. Your final payment amount is
                  calculated securely by our server.
                </p>

                {checkoutError && (
                  <div className="cart-checkout-error" role="alert">
                    {checkoutError}
                  </div>
                )}

                <button
                  type="submit"
                  className="cart-checkout-button"
                  disabled={isSubmitting}
                >
                  {isSubmitting
                    ? "CONNECTING TO PAYMENT..."
                    : "PROCEED TO SECURE PAYMENT"}
                </button>

                <p className="cart-checkout-caption">
                  A considered experience, from selection to delivery.
                </p>

                <p className="cart-secure-note">
                  <span aria-hidden="true">◇</span>
                  Secure payment powered by Monnify.
                </p>
              </aside>
            </div>
          </form>
        )}
      </section>

      <Footer settings={settings} />
    </main>
  );
}
