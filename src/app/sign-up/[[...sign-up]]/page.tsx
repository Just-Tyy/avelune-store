
import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { SignUp } from "@clerk/nextjs";
import { authAppearance } from "@/components/auth/auth-appearance";

export default function SignUpPage() {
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
              Preparing your registration experience...
            </div>
          }
        >
          <SignUp
            appearance={authAppearance}
            signInUrl="/sign-in"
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
