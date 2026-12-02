
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { SignIn } from "@clerk/nextjs";
import { authAppearance } from "@/components/auth/auth-appearance";

export default function SignInPage() {
  return (
    <main className="auth-page">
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

      <p className="auth-bottom-note">
        AVELUNE — WEAR YOUR INDIVIDUALITY
      </p>
    </main>
  );
}
