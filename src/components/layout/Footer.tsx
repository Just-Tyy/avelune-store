
import Image from "next/image";
import Link from "next/link";
import type { StorefrontSettings } from "@/lib/store-settings";

type FooterProps = {
  settings?: StorefrontSettings;
};

type SocialPlatform = "instagram" | "pinterest" | "tiktok";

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

function SocialIcon({ platform }: { platform: SocialPlatform }) {
  const common = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.5,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (platform) {
    case "instagram":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle
            cx="17.5"
            cy="6.5"
            r=".8"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );

    case "pinterest":
      return (
        <svg {...common}>
          <path
            d="M12 3.5a8.5 8.5 0 0 0-3.1 16.4c-.1-1.3 0-2.5.3-3.7l1.2-5.1s-.3-.6-.3-1.5c0-1.4.8-2.4 1.8-2.4.8 0 1.2.6 1.2 1.4 0 .9-.6 2.3-.9 3.6-.3 1.1.5 2 1.6 2 1.9 0 3.3-2 3.3-4.9 0-2.5-1.8-4.2-4.4-4.2-3 0-4.8 2.2-4.8 4.5 0 .9.3 1.8.8 2.3.2.2.2.3.1.6l-.3 1c-.1.3-.3.4-.6.2-1.2-.6-1.9-2.4-1.9-3.9 0-3.2 2.4-6.2 7-6.2 3.7 0 6.6 2.7 6.6 6.3 0 3.8-2.4 6.9-5.7 6.9-1.1 0-2.2-.6-2.6-1.3l-.7 2.7c-.3 1-.9 2.1-1.4 2.9A8.5 8.5 0 1 0 12 3.5Z"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      );

    case "tiktok":
      return (
        <svg {...common}>
          <path d="M14 3v11.1a4.1 4.1 0 1 1-3.5-4.05" />
          <path d="M14 3c.5 3.1 2.4 5 5.5 5.3" />
        </svg>
      );
  }
}

export default function Footer({
  settings = fallbackSettings,
}: FooterProps) {
  const storeName = settings.store_name?.trim() || "AVELUNE";

  const socialLinks: {
    label: string;
    url: string | null;
    platform: SocialPlatform;
  }[] = [
    {
      label: "Instagram",
      url: settings.instagram_url,
      platform: "instagram",
    },
    {
      label: "Pinterest",
      url: settings.pinterest_url,
      platform: "pinterest",
    },
    {
      label: "TikTok",
      url: settings.tiktok_url,
      platform: "tiktok",
    },
  ];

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
            <span className="footer-link-arrow" aria-hidden="true">
              ↗
            </span>
          </Link>

          <Link href="/shop">
            <span>Shop</span>
            <span className="footer-link-arrow" aria-hidden="true">
              ↗
            </span>
          </Link>

          <Link href="/#collections">
            <span>Collections</span>
            <span className="footer-link-arrow" aria-hidden="true">
              ↗
            </span>
          </Link>
        </nav>

        <div className="footer-column">
          <span className="footer-label">CONNECT</span>

          <Link href="/contact">
            <span>Contact</span>
            <span className="footer-link-arrow" aria-hidden="true">
              ↗
            </span>
          </Link>

          <div className="footer-socials">
            <span className="footer-socials-label">
              <span>FOLLOW AVELUNE</span>
            </span>

            <div className="footer-socials-list">
              {socialLinks.map((social) => {
                const icon = (
                  <>
                    <span className="footer-social-icon">
                      <SocialIcon platform={social.platform} />
                    </span>

                  </>
                );

                return social.url?.trim() ? (
                  <a
                    key={social.label}
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="footer-social-item"
                    aria-label={`AVELUNE on ${social.label}`}
                  >
                    {icon}
                  </a>
                ) : (
                  <span
                    key={social.label}
                    className="footer-social-item is-unlinked"
                    aria-label={`${social.label} profile coming soon`}
                    title={`${social.label} — coming soon`}
                  >
                    {icon}
                  </span>
                );
              })}
            </div>
          </div>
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
