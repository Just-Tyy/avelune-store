
import Image from "next/image";
import Link from "next/link";
import type { StorefrontSettings } from "@/lib/store-settings";

type FooterProps = {
  settings?: StorefrontSettings;
};

const fallbackSettings: StorefrontSettings = {
  store_name: "AVELUNE",
  store_description:
    "A different perspective on fashion. An expression of individuality.",
  logo_url: null,
  support_email: "hello@avelune.com",
  support_phone: null,
  country_code: "",
  currency_code: "",
  timezone: "",
  address_line: null,
  city: null,
  state_region: null,
  postal_code: null,
  instagram_url: null,
  pinterest_url: null,
  facebook_url: null,
  tiktok_url: null,
};

export default function Footer({
  settings = fallbackSettings,
}: FooterProps) {
  const storeName = settings.store_name?.trim() || "AVELUNE";

  const socialLinks = [
    { label: "Instagram", url: settings.instagram_url },
    { label: "Pinterest", url: settings.pinterest_url },
    { label: "Facebook", url: settings.facebook_url },
    { label: "TikTok", url: settings.tiktok_url },
  ].filter(
    (item): item is { label: string; url: string } =>
      Boolean(item.url?.trim()),
  );

  const email = settings.support_email?.trim();
  const phone = settings.support_phone?.trim();

  // Convert the saved phone number into an international WhatsApp number.
  const whatsappNumber = phone
    ? phone.replace(/\D/g, "").replace(/^0/, "234")
    : "";

  const whatsappUrl = whatsappNumber
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `Hello ${storeName}, I would like to make an enquiry.`,
      )}`
    : "";

  const logo = settings.logo_url || "/logos/avelune-monogram.png";

  return (
    <footer className="site-footer" id="contact">
      <div className="footer-topline">
        <span>AVELUNE</span>
        <span>A DIFFERENT PERSPECTIVE ON FASHION</span>
      </div>

      <div className="footer-main">
        <div className="footer-brand">
          <Link
            href="/"
            className="footer-logo-link"
            aria-label={`${storeName} home`}
          >
            <span
              className="footer-logo-orbit footer-logo-orbit-one"
              aria-hidden="true"
            />
            <span
              className="footer-logo-orbit footer-logo-orbit-two"
              aria-hidden="true"
            />
            <span className="footer-logo-glow" aria-hidden="true" />

            <Image
              src={logo}
              alt={`${storeName} logo`}
              width={573}
              height={361}
              className="footer-logo"
              sizes="(max-width: 760px) 110px, 135px"
              unoptimized={Boolean(settings.logo_url)}
            />
          </Link>

          <p className="footer-brand-description">
            {settings.store_description?.trim() ||
              fallbackSettings.store_description}
          </p>

          <span className="footer-brand-note">
            WEAR YOUR INDIVIDUALITY.
          </span>
        </div>

        <nav className="footer-column" aria-label="Explore">
          <span className="footer-label">EXPLORE</span>

          <Link href="/">
            <span>Home</span>
            <span className="footer-link-arrow" aria-hidden="true">↗</span>
          </Link>

          <Link href="/shop">
            <span>Shop</span>
            <span className="footer-link-arrow" aria-hidden="true">↗</span>
          </Link>

          <Link href="/#collections">
            <span>Collections</span>
            <span className="footer-link-arrow" aria-hidden="true">↗</span>
          </Link>
        </nav>

        <div className="footer-column">
          <span className="footer-label">CONNECT</span>

          <Link href="/contact">
            <span>Contact</span>
            <span className="footer-link-arrow" aria-hidden="true">↗</span>
          </Link>

          {email && (
            <a href={`mailto:${email}`}>
              <span>Email us</span>
              <span className="footer-link-arrow" aria-hidden="true">↗</span>
            </a>
          )}

          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>WhatsApp</span>
              <span className="footer-link-arrow" aria-hidden="true">↗</span>
            </a>
          )}

          {socialLinks.map((social) => (
            <a
              key={social.label}
              href={social.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <span>{social.label}</span>
              <span className="footer-link-arrow" aria-hidden="true">↗</span>
            </a>
          ))}
        </div>
      </div>

      <div className="footer-bottom">
        <span>
          © {new Date().getFullYear()} {storeName}
        </span>

        <span className="footer-bottom-motto">
          AN EXPRESSION OF INDIVIDUALITY
        </span>

        <a href="#" className="footer-back-to-top">
          <span>BACK TO TOP</span>
          <span aria-hidden="true">↑</span>
        </a>
      </div>
    </footer>
  );
}
