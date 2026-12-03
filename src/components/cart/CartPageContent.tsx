
"use client";

import { useEffect, useState, type FormEvent } from "react";
import Image from "next/image";
import Link from "next/link";

import { useCart } from "@/components/cart/CartProvider";
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";

import type { StorefrontSettings } from "@/lib/store-settings";
import {
  convertCurrency,
  type StoreExchangeRate,
} from "@/lib/currency-conversion";
import type { DisplayCurrency } from "@/lib/store-currency";

type CartPageContentProps = {
  settings: StorefrontSettings;
  exchangeRates: StoreExchangeRate[];
  displayCurrency: DisplayCurrency;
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

type CheckoutQuote = {
  amount: number;
  currency: "NGN";
  exchangeRate?: number;
  referenceRate?: number;
  bufferPercent?: number;
};

type ConvertedCartItem = {
  variantId: string;
  slug: string;
  name: string;
  collectionName: string;
  size: string;
  color: string;
  productSku: string;
  imagePath: string;
  quantity: number;
  availableQuantity: number;
  sourceCurrency: string;
  convertedLineTotal: number | null;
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
  if (!Number.isFinite(price)) {
    return "Price unavailable";
  }

  try {
    return new Intl.NumberFormat("en", {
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

function safelyConvertCurrency(
  amount: number,
  sourceCurrency: string,
  targetCurrency: DisplayCurrency,
  exchangeRates: StoreExchangeRate[]
): number | null {
  if (!Number.isFinite(amount) || amount < 0) {
    return null;
  }

  try {
    const converted = convertCurrency(
      amount,
      sourceCurrency,
      targetCurrency,
      exchangeRates
    );

    return Number.isFinite(converted) && converted >= 0
      ? converted
      : null;
  } catch {
    return null;
  }
}

function getOptionalNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === "") {
    return undefined;
  }

  const parsed = Number(value);

  return Number.isFinite(parsed) ? parsed : undefined;
}

function getExchangeRate(
  exchangeRates: StoreExchangeRate[],
  quoteCurrency: string
): StoreExchangeRate | undefined {
  return exchangeRates.find(
    (rate) =>
      rate.baseCurrency.toUpperCase() === "USD" &&
      rate.quoteCurrency.toUpperCase() ===
        quoteCurrency.toUpperCase()
  );
}

function formatRate(
  rate: StoreExchangeRate,
  currency: string
) {
  return `${formatPrice(rate.effectiveRate, currency)} / USD`;
}

export default function CartPageContent({
  settings,
  exchangeRates,
  displayCurrency,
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

  const [checkoutQuote, setCheckoutQuote] =
    useState<CheckoutQuote | null>(null);

  const [isQuoteLoading, setIsQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");

  const currency = displayCurrency;

  // Original cart prices and currencies remain unchanged.
  const convertedItems = items.map((item): ConvertedCartItem => {
    const sourceCurrency = (
      item.currency || "USD"
    ).trim().toUpperCase();

    const sourceUnitPrice = Number(item.unitPrice);
    const sourceLineTotal = sourceUnitPrice * item.quantity;

    const convertedLineTotal = safelyConvertCurrency(
      sourceLineTotal,
      sourceCurrency,
      currency,
      exchangeRates
    );

    return {
      variantId: item.variantId,
      slug: item.slug,
      name: item.name,
      collectionName: item.collectionName,
      size: item.size ?? "",
      color: item.color ?? "",
      productSku: item.productSku ?? "",
      imagePath: item.imagePath ?? "",
      quantity: item.quantity,
      availableQuantity: item.availableQuantity,
      sourceCurrency,
      convertedLineTotal,
    };
  });

  const hasUnavailableConversion = convertedItems.some(
    (item) => item.convertedLineTotal === null
  );

  const convertedSubtotal = hasUnavailableConversion
    ? null
    : roundMoney(
        convertedItems.reduce(
          (total, item) =>
            total + (item.convertedLineTotal ?? 0),
          0
        )
      );

  const usdToNgnRate = getExchangeRate(
    exchangeRates,
    "NGN"
  );

  const displayExchangeRate = getExchangeRate(
    exchangeRates,
    currency
  );

  // Derive the USD equivalent of the selected display subtotal.
  const usdEquivalent =
    convertedSubtotal === null
      ? null
      : currency === "USD"
        ? convertedSubtotal
        : currency === "NGN"
          ? null
          : safelyConvertCurrency(
              convertedSubtotal,
              currency,
              "USD" as DisplayCurrency,
              exchangeRates
            );

  // Indicative NGN equivalent for the explanatory breakdown.
  // The server quote remains the payment authority.
  const indicativeNgnAmount =
    usdEquivalent === null
      ? null
      : safelyConvertCurrency(
          usdEquivalent,
          "USD",
          "NGN",
          exchangeRates
        );

  const quoteItemsKey = JSON.stringify(
    items.map((item) => ({
      variantId: item.variantId,
      quantity: item.quantity,
    }))
  );

  // Retrieve the authoritative server-calculated NGN estimate.
  useEffect(() => {
    if (!isLoaded || items.length === 0) {
      setCheckoutQuote(null);
      setQuoteError("");
      setIsQuoteLoading(false);
      return;
    }

    const controller = new AbortController();

    async function loadCheckoutQuote() {
      setIsQuoteLoading(true);
      setQuoteError("");
      setCheckoutQuote(null);

      try {
        const response = await fetch("/api/checkout/quote", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          cache: "no-store",
          signal: controller.signal,
          body: JSON.stringify({
            items: JSON.parse(quoteItemsKey),
          }),
        });

        const result = await response.json();

        if (!response.ok) {
          throw new Error(
            result.error ||
              "Unable to calculate the current NGN checkout estimate."
          );
        }

        const quote = result.quote;
        const amount = Number(quote?.amount);

        if (
          !quote ||
          quote.currency !== "NGN" ||
          !Number.isFinite(amount) ||
          amount <= 0
        ) {
          throw new Error(
            "The server returned an invalid checkout estimate."
          );
        }

        if (!controller.signal.aborted) {
          setCheckoutQuote({
            amount,
            currency: "NGN",
            exchangeRate: getOptionalNumber(
              quote.effectiveRate
            ),
            referenceRate: getOptionalNumber(
              quote.referenceRate
            ),
            bufferPercent: getOptionalNumber(
              quote.bufferPercent
            ),
          });
        }
      } catch (error) {
        if (controller.signal.aborted) return;

        setCheckoutQuote(null);

        setQuoteError(
          error instanceof Error
            ? error.message
            : "Unable to calculate the current NGN checkout estimate."
        );
      } finally {
        if (!controller.signal.aborted) {
          setIsQuoteLoading(false);
        }
      }
    }

    loadCheckoutQuote();

    return () => {
      controller.abort();
    };
  }, [isLoaded, quoteItemsKey, items.length]);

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

  async function handleCheckout(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!items.length) {
      setCheckoutError("Your shopping bag is empty.");
      return;
    }

    if (isSubmitting) return;

    setCheckoutError("");
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/checkout/initialize", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        cache: "no-store",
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
          result.error ||
            "We couldn't start checkout. Please try again."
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

  const header = (
    <Header
      settings={settings}
      exchangeRates={exchangeRates}
      displayCurrency={displayCurrency}
    />
  );

  if (!isLoaded) {
    return (
      <main className="site-shell">
        {header}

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
        {header}

        <section className="cart-page">
          <div className="cart-payment-confirmation">
            <span className="cart-eyebrow">ORDER CONFIRMED</span>

            <h1>
              Thank you for choosing {settings.store_name}.
            </h1>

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
      {header}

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
                            onClick={() =>
                              removeItem(item.variantId)
                            }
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
                            {item.convertedLineTotal === null
                              ? "Price unavailable"
                              : formatPrice(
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
                          updateAddress(
                            "addressLine1",
                            event.target.value
                          )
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
                          updateAddress(
                            "addressLine2",
                            event.target.value
                          )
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
                          updateAddress(
                            "postalCode",
                            event.target.value
                          )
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
                    payment. Payments are currently processed in NGN.
                    The NGN estimate below is calculated by our server
                    using the original product prices and current
                    checkout exchange rate.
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
                    {convertedSubtotal === null
                      ? "Unavailable"
                      : formatPrice(convertedSubtotal, currency)}
                  </span>
                </div>

                <div className="cart-summary-line">
                  <span>Delivery cost</span>
                  <span>Confirmed before fulfilment</span>
                </div>

                <div className="cart-summary-divider" />

                <div className="cart-summary-total">
                  <span>SUBTOTAL</span>
                  <strong>
                    {convertedSubtotal === null
                      ? "Unavailable"
                      : formatPrice(convertedSubtotal, currency)}
                  </strong>
                </div>

                {/* SERVER-CALCULATED NGN PAYMENT ESTIMATE */}

                <div className="cart-checkout-currency">
                  <span className="cart-eyebrow">
                    MONNIFY PAYMENT ESTIMATE
                  </span>

                  {isQuoteLoading ? (
                    <p role="status">
                      Calculating your NGN payment estimate...
                    </p>
                  ) : checkoutQuote ? (
                    <>
                      <div className="cart-currency-line">
                        <span>Estimated amount payable (NGN)</span>
                        <strong>
                          {formatPrice(
                            checkoutQuote.amount,
                            checkoutQuote.currency
                          )}
                        </strong>
                      </div>

                      <p>
                        This estimate is calculated securely from
                        current product and variant prices stored
                        on our server.
                      </p>

                      <p>
                        The final amount will be recalculated during
                        checkout before Monnify payment is initiated.
                      </p>
                    </>
                  ) : (
                    <p role="status">
                      {quoteError ||
                        "Your NGN payment estimate will appear here once it is available."}
                    </p>
                  )}
                </div>

                {/* EXPANDABLE CURRENCY CONVERSION BREAKDOWN */}

                <details className="cart-checkout-currency cart-conversion-breakdown">
                  <summary className="cart-conversion-summary">
                    <span className="cart-eyebrow">
                      YOUR CURRENCY CONVERSION BREAKDOWN
                    </span>
                    <span className="cart-conversion-toggle">
                      VIEW DETAILS
                    </span>
                  </summary>

                  <div className="cart-conversion-content">
                    <div className="cart-currency-line">
                      <span>Your displayed subtotal</span>
                      <strong>
                        {convertedSubtotal === null
                          ? "Unavailable"
                          : formatPrice(convertedSubtotal, currency)}
                      </strong>
                    </div>

                    {currency === "NGN" ? (
                      <div className="cart-conversion-stage">
                        <span className="cart-eyebrow">
                          PAYMENT CURRENCY
                        </span>

                        <div className="cart-currency-line">
                          <span>Display currency</span>
                          <strong>NGN</strong>
                        </div>

                        <p>
                          Your order is already displayed in
                          Nigerian Naira. No display-currency
                          conversion is required.
                        </p>
                      </div>
                    ) : currency === "USD" ? (
                      <div className="cart-conversion-stage">
                        <span className="cart-eyebrow">
                          STAGE 1 — USD → NGN
                        </span>

                        {usdToNgnRate ? (
                          <>
                            <div className="cart-currency-line">
                              <span>USD reference rate</span>
                              <strong>
                                {formatPrice(
                                  usdToNgnRate.referenceRate,
                                  "NGN"
                                )}{" "}
                                / USD
                              </strong>
                            </div>

                            <div className="cart-currency-line">
                              <span>AVELUNE pricing adjustment</span>
                              <strong>
                                {usdToNgnRate.bufferPercent}%
                              </strong>
                            </div>

                            <div className="cart-currency-effective">
                              <span>APPLIED EXCHANGE RATE</span>
                              <strong>
                                {formatRate(usdToNgnRate, "NGN")}
                              </strong>
                            </div>

                            {usdEquivalent !== null &&
                              indicativeNgnAmount !== null && (
                                <div className="cart-conversion-calculation">
                                  <span>ESTIMATED CONVERSION</span>

                                  <strong>
                                    {formatPrice(usdEquivalent, "USD")}
                                    {" "}×{" "}
                                    {formatPrice(
                                      usdToNgnRate.effectiveRate,
                                      "NGN"
                                    )}
                                  </strong>

                                  <strong>
                                    ≈{" "}
                                    {formatPrice(
                                      indicativeNgnAmount,
                                      "NGN"
                                    )}
                                  </strong>
                                </div>
                              )}
                          </>
                        ) : (
                          <p>
                            The USD to NGN exchange rate is currently
                            unavailable.
                          </p>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="cart-conversion-stage">
                          <span className="cart-eyebrow">
                            STAGE 1 — {currency} → USD
                          </span>

                          {displayExchangeRate ? (
                            <>
                              <div className="cart-currency-line">
                                <span>{currency} reference rate</span>
                                <strong>
                                  {formatPrice(
                                    displayExchangeRate.referenceRate,
                                    currency
                                  )}{" "}
                                  / USD
                                </strong>
                              </div>

                              <div className="cart-currency-line">
                                <span>AVELUNE pricing adjustment</span>
                                <strong>
                                  {displayExchangeRate.bufferPercent}%
                                </strong>
                              </div>

                              <div className="cart-currency-effective">
                                <span>APPLIED DISPLAY RATE</span>
                                <strong>
                                  {formatRate(
                                    displayExchangeRate,
                                    currency
                                  )}
                                </strong>
                              </div>

                              {convertedSubtotal !== null &&
                                usdEquivalent !== null && (
                                  <div className="cart-conversion-calculation">
                                    <span>USD EQUIVALENT</span>

                                    <strong>
                                      {formatPrice(
                                        convertedSubtotal,
                                        currency
                                      )}
                                      {" "}÷{" "}
                                      {displayExchangeRate.effectiveRate.toFixed(5)}
                                    </strong>

                                    <strong>
                                      ≈{" "}
                                      {formatPrice(
                                        usdEquivalent,
                                        "USD"
                                      )}
                                    </strong>
                                  </div>
                                )}
                            </>
                          ) : (
                            <p>
                              The selected currency conversion rate
                              is currently unavailable.
                            </p>
                          )}
                        </div>

                        <div className="cart-conversion-stage">
                          <span className="cart-eyebrow">
                            STAGE 2 — USD → NGN
                          </span>

                          {usdToNgnRate ? (
                            <>
                              <div className="cart-currency-line">
                                <span>USD reference rate</span>
                                <strong>
                                  {formatPrice(
                                    usdToNgnRate.referenceRate,
                                    "NGN"
                                  )}{" "}
                                  / USD
                                </strong>
                              </div>

                              <div className="cart-currency-line">
                                <span>AVELUNE pricing adjustment</span>
                                <strong>
                                  {usdToNgnRate.bufferPercent}%
                                </strong>
                              </div>

                              <div className="cart-currency-effective">
                                <span>APPLIED PAYMENT RATE</span>
                                <strong>
                                  {formatRate(
                                    usdToNgnRate,
                                    "NGN"
                                  )}
                                </strong>
                              </div>

                              {usdEquivalent !== null &&
                                indicativeNgnAmount !== null && (
                                  <div className="cart-conversion-calculation">
                                    <span>NGN EQUIVALENT</span>

                                    <strong>
                                      {formatPrice(
                                        usdEquivalent,
                                        "USD"
                                      )}
                                      {" "}×{" "}
                                      {formatPrice(
                                        usdToNgnRate.effectiveRate,
                                        "NGN"
                                      )}
                                    </strong>

                                    <strong>
                                      ≈{" "}
                                      {formatPrice(
                                        indicativeNgnAmount,
                                        "NGN"
                                      )}
                                    </strong>
                                  </div>
                                )}
                            </>
                          ) : (
                            <p>
                              The USD to NGN exchange rate is currently
                              unavailable.
                            </p>
                          )}
                        </div>
                      </>
                    )}

                    {/* SINGLE EXPLANATION OF THE 3% ADJUSTMENT */}

                    {currency !== "NGN" && (
                      <div className="cart-conversion-buffer-note">
                        <strong>
                          Why is there a 3% exchange-rate adjustment?
                        </strong>

                        <p>
                          AVELUNE applies a 3% adjustment to the
                          reference exchange rate to account for
                          exchange-rate fluctuations and provide
                          a more consistent pricing basis. This
                          adjustment is already reflected in the
                          applied rate shown above. It is not an
                          additional fee charged at checkout.
                        </p>
                      </div>
                    )}

                    <p className="cart-conversion-disclaimer">
                      This breakdown illustrates the currency
                      conversion using AVELUNE&apos;s displayed
                      exchange rates. Minor differences may occur
                      due to rounding. The server-calculated NGN
                      checkout estimate above remains authoritative.
                    </p>
                  </div>
                </details>

                <p className="cart-summary-note">
                  Your order is displayed in {currency}. Monnify
                  currently processes payments in NGN. The final
                  NGN payment amount is calculated securely by our
                  server using original product prices and the
                  applicable checkout exchange rate. Your confirmed
                  payment amount will be shown before payment is
                  initiated. Delivery costs and applicable taxes
                  will be confirmed before fulfilment.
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
