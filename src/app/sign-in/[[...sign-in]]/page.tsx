
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { SignIn } from "@clerk/nextjs";

const authAppearance = {
  elements: {
    rootBox: "avelune-clerk-root",
    card: "avelune-clerk-card",
    header: "avelune-clerk-header",
    headerTitle: "avelune-clerk-title",
    headerSubtitle: "avelune-clerk-subtitle",
    formFieldLabel: "avelune-clerk-label",
    formFieldInput: "avelune-clerk-input",
    formButtonPrimary: "avelune-clerk-primary-button",
    socialButtonsBlockButton: "avelune-clerk-social-button",
    dividerLine: "avelune-clerk-divider-line",
    dividerText: "avelune-clerk-divider-text",
    footer: "avelune-clerk-footer",
    footerActionText: "avelune-clerk-footer",
    footerActionLink: "avelune-clerk-link",
  },
  options: {
    socialButtonsPlacement: "top" as const,
    socialButtonsVariant: "blockButton" as const,
    showOptionalFields: false,
  },
};

export default function SignInPage() {
  return (
    <main className="auth-page">
      {/* AVELUNE Monogram */}
      <Link
        href="/"
        className="auth-brand"
        aria-label="AVELUNE home"
      >
        <Image
          src="/logos/avelune-monogram.png"
          alt="AVELUNE"
          width={120}
          height={120}
          priority
        />
      </Link>

      {/* Sign-in form */}
      <div className="auth-content">
        <Suspense
          fallback={
            <div className="auth-loading">
              Preparing your sign-in experience...
            </div>
          }
        >
          <SignIn
            appearance={authAppearance}
            signUpUrl="/sign-up"
            fallbackRedirectUrl="/"
          />
        </Suspense>
      </div>

      {/* Brand signature */}
      <p className="auth-bottom-note">
        AVELUNE — WEAR YOUR INDIVIDUALITY
      </p>
    </main>
  );
}
