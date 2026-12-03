
import Header from "@/components/layout/Header";
import Footer from "@/components/layout/Footer";
import ContactEnquiryForm from "@/components/contact/ContactEnquiryForm";

import { getStorefrontSettings } from "@/lib/store-settings";
import { getStoreExchangeRates } from "@/lib/exchange-rate";
import { getCustomerCurrencyContext } from "@/lib/store-currency";

import styles from "./contact.module.css";

export const instant = false;

const DEFAULT_EMAIL = "fatai.abiodunkomolafe@gmail.com";
const DEFAULT_WHATSAPP = "2349031724197";

const faqs = [
  {
    question: "How can I place an order?",
    answer:
      "Explore our collections, select your preferred piece and available options, add it to your cart, and proceed through our website checkout.",
  },
  {
    question: "How do I know which size to choose?",
    answer:
      "Please consult the available product sizing information before ordering. If you need further guidance, contact our team and we'll be happy to assist.",
  },
  {
    question: "Can I make an enquiry before ordering?",
    answer:
      "Absolutely. You can reach us by email, WhatsApp or the enquiry form on this page. Please include the product name where possible.",
  },
  {
    question: "Can I enquire about custom measurements?",
    answer:
      "Please contact our team with details of the garment you're interested in and your measurement requirements. We'll advise you on the available options.",
  },
  {
    question: "How can I get help with an existing order?",
    answer:
      "Send us an enquiry with your order reference so our team can identify the order and assist you.",
  },
  {
    question: "Where can I find information about delivery and returns?",
    answer:
      "Please contact our team for assistance with delivery and return enquiries. Any applicable store policies will be communicated before your purchase.",
  },
];

function createEmailLink(email: string) {
  const subject = "AVELUNE — Customer Enquiry";

  const body = [
    "Dear AVELUNE Team,",
    "",
    "I hope this message finds you well.",
    "",
    "I am reaching out regarding your products and services and would appreciate your assistance with an enquiry.",
    "",
    "My enquiry is as follows:",
    "",
    "[Please write your enquiry here]",
    "",
    "Thank you for your time. I look forward to hearing from you.",
    "",
    "Kind regards,",
    "[Your Name]",
  ].join("\n");

  return `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

function createWhatsAppLink(phone: string) {
  const message = [
    "Hello AVELUNE,",
    "",
    "I recently visited your website and would love to make an enquiry.",
    "",
    "Could you please assist me with some information?",
    "",
    "Thank you.",
  ].join("\n");

  return `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(message)}`;
}

export default async function ContactPage() {
  const [settings, exchangeRates, currencyContext] =
    await Promise.all([
      getStorefrontSettings(),
      getStoreExchangeRates(),
      getCustomerCurrencyContext(),
    ]);

  const email = settings.support_email?.trim() || DEFAULT_EMAIL;
  const whatsapp = settings.support_phone?.trim() || DEFAULT_WHATSAPP;

  return (
    <div className={styles.page}>
      <Header
        settings={settings}
        exchangeRates={exchangeRates}
        displayCurrency={currencyContext.displayCurrency}
      />

      <main id="top" className={styles.main}>
        <section className={styles.hero}>
          <div className={styles.heroTopline}>
            <span>CUSTOMER CARE</span>
            <span>AVELUNE / CONTACT</span>
          </div>

          <div className={styles.heroContent}>
            <span className={styles.eyebrow}>
              A PERSONAL CONNECTION
            </span>

            <h1>
              We&apos;re here
              <br />
              <em>to help.</em>
            </h1>

            <p>
              Thoughtful service is part of the experience.
              Whether you have a question about a piece, an order,
              or simply need a little guidance, we&apos;re always glad
              to hear from you.
            </p>
          </div>

          <div className={styles.heroBottom}>
            <span>CONSIDERED SERVICE. PERSONAL ATTENTION.</span>
            <span>01 — GET IN TOUCH</span>
          </div>
        </section>

        <section className={styles.contactSection}>
          <div className={styles.sectionHeading}>
            <span className={styles.eyebrow}>LET&apos;S CONNECT</span>
            <h2>Choose how you&apos;d like to reach us.</h2>
            <p>
              Whether you prefer a written enquiry or a direct
              conversation, we&apos;re just a message away.
            </p>
          </div>

          <div className={styles.contactGrid}>
            <a
              href={createEmailLink(email)}
              className={styles.contactCard}
            >
              <div className={styles.cardTopline}>
                <span>01 / EMAIL</span>
                <span aria-hidden="true">↗</span>
              </div>

              <div>
                <span className={styles.contactIcon} aria-hidden="true">
                  ✉
                </span>
                <h3>Write to us.</h3>
                <p>
                  For product questions, order assistance and
                  general enquiries.
                </p>
              </div>

              <div className={styles.cardAction}>
                <span>{email}</span>
                <span>SEND AN EMAIL ↗</span>
              </div>
            </a>

            <a
              href={createWhatsAppLink(whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.contactCard}
            >
              <div className={styles.cardTopline}>
                <span>02 / WHATSAPP</span>
                <span aria-hidden="true">↗</span>
              </div>

              <div>
                <span className={styles.contactIcon} aria-hidden="true">
                  ◉
                </span>
                <h3>Let&apos;s talk.</h3>
                <p>
                  For a more direct conversation with our team
                  about your questions or preferences.
                </p>
              </div>

              <div className={styles.cardAction}>
                <span>+234 903 172 4197</span>
                <span>START A CONVERSATION ↗</span>
              </div>
            </a>
          </div>
        </section>

        <section className={styles.enquirySection}>
          <div className={styles.enquiryIntro}>
            <span className={styles.eyebrow}>WE&apos;RE LISTENING</span>

            <h2>
              Tell us what
              <br />
              <em>you have in mind.</em>
            </h2>

            <p>
              Share a few details and we&apos;ll help direct your
              enquiry to the right place.
            </p>

            <div className={styles.enquiryNote}>
              <span>PERSONAL ENQUIRIES</span>
              <span>PRODUCT &amp; ORDER SUPPORT</span>
              <span>CUSTOM MEASUREMENT QUESTIONS</span>
            </div>
          </div>

          <ContactEnquiryForm email={email} />
        </section>

        <section className={styles.faqSection}>
          <div className={styles.faqIntro}>
            <span className={styles.eyebrow}>A LITTLE CLARITY</span>

            <h2>
              Frequently
              <br />
              <em>asked questions.</em>
            </h2>

            <p>
              A few helpful answers to make your experience
              with AVELUNE that much easier.
            </p>

            <a href={`mailto:${email}`} className={styles.faqContact}>
              STILL HAVE A QUESTION? <span>CONTACT US ↗</span>
            </a>
          </div>

          <div className={styles.faqList}>
            {faqs.map((faq, index) => (
              <details className={styles.faqItem} key={faq.question}>
                <summary>
                  <span className={styles.faqNumber}>
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <span className={styles.faqQuestion}>
                    {faq.question}
                  </span>

                  <span className={styles.faqToggle} aria-hidden="true">
                    +
                  </span>
                </summary>

                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className={styles.closing}>
          <span className={styles.eyebrow}>AVELUNE</span>

          <h2>
            Every detail
            <br />
            <em>matters.</em>
          </h2>

          <p>
            Thank you for taking an interest in AVELUNE.
            We look forward to connecting with you.
          </p>
        </section>
      </main>

      <Footer settings={settings} />
    </div>
  );
}
