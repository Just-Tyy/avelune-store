
"use client";

import { useState, type FormEvent } from "react";
import styles from "@/app/contact/contact.module.css";

type Props = {
  email: string;
};

const enquiryOptions = [
  "General enquiry",
  "Product enquiry",
  "Existing order",
  "Custom measurements",
  "Delivery enquiry",
  "Returns enquiry",
];

export default function ContactEnquiryForm({ email }: Props) {
  const [name, setName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [category, setCategory] = useState("General enquiry");
  const [orderNumber, setOrderNumber] = useState("");
  const [message, setMessage] = useState("");
  const [notice, setNotice] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const subject = `AVELUNE — ${category}`;

    const body = [
      "Dear AVELUNE Team,",
      "",
      "I would like to make the following enquiry.",
      "",
      `Name: ${name}`,
      `Email: ${customerEmail}`,
      `Enquiry type: ${category}`,
      `Order reference: ${orderNumber || "Not provided"}`,
      "",
      "Message:",
      message,
      "",
      "Kind regards,",
      name,
    ].join("\n");

    const mailto = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    setNotice("Your email application will open with your enquiry prepared.");
    window.location.href = mailto;
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <div className={styles.formHeading}>
        <span>YOUR ENQUIRY</span>
        <span>ALL FIELDS MARKED * ARE REQUIRED</span>
      </div>

      <label className={styles.field}>
        <span>FULL NAME *</span>
        <input
          required
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Your name"
        />
      </label>

      <label className={styles.field}>
        <span>EMAIL ADDRESS *</span>
        <input
          required
          type="email"
          autoComplete="email"
          value={customerEmail}
          onChange={(event) => setCustomerEmail(event.target.value)}
          placeholder="you@example.com"
        />
      </label>

      {/* CUSTOM ENQUIRY DROPDOWN */}
      <label className={styles.field}>
        <span>WHAT CAN WE HELP YOU WITH? *</span>

        <details className={styles.enquiryDropdown}>
          <summary className={styles.enquiryDropdownTrigger}>
            <span>{category}</span>
            <span className={styles.enquiryDropdownIcon} aria-hidden="true">
              +
            </span>
          </summary>

          <div className={styles.enquiryDropdownPanel}>
            {enquiryOptions.map((option, index) => (
              <button
                key={option}
                type="button"
                aria-pressed={category === option}
                className={`${styles.enquiryDropdownOption} ${
                  category === option
                    ? styles.enquiryDropdownSelected
                    : ""
                }`}
                onClick={(event) => {
                  setCategory(option);
                  event.currentTarget
                    .closest("details")
                    ?.removeAttribute("open");
                }}
              >
                <span className={styles.enquiryOptionNumber}>
                  0{index + 1}
                </span>

                <span>{option}</span>

                <span
                  className={styles.enquiryOptionCheck}
                  aria-hidden="true"
                >
                  {category === option ? "✓" : ""}
                </span>
              </button>
            ))}
          </div>
        </details>
      </label>

      <label className={styles.field}>
        <span>
          ORDER REFERENCE <small>OPTIONAL</small>
        </span>
        <input
          value={orderNumber}
          onChange={(event) => setOrderNumber(event.target.value)}
          placeholder="If your enquiry concerns an order"
        />
      </label>

      <label className={styles.field}>
        <span>YOUR MESSAGE *</span>
        <textarea
          required
          rows={5}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Tell us how we can help..."
        />
      </label>

      <button className={styles.submitButton} type="submit">
        <span>PREPARE MY ENQUIRY</span>
        <span aria-hidden="true">↗</span>
      </button>

      <p className={styles.formDisclaimer}>
        Submitting opens your email application with your
        enquiry prepared. You can review and send it from there.
      </p>

      {notice && (
        <p className={styles.formNotice} role="status">
          {notice}
        </p>
      )}
    </form>
  );
}
