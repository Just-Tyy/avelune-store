
import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import { Cormorant_Garamond, Manrope } from "next/font/google";
import { CartProvider } from "@/components/cart/CartProvider";
import "./globals.css";

const editorial = Cormorant_Garamond({
  subsets: ["latin"],
  variable: "--font-editorial",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const modern = Manrope({
  subsets: ["latin"],
  variable: "--font-modern",
  display: "swap",
});

export const metadata: Metadata = {
  title: "AVELUNE — Wear Your Individuality",
  description:
    "Discover AVELUNE. A considered expression of individuality through contemporary fashion.",
  applicationName: "AVELUNE",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth">
      <body className={`${editorial.variable} ${modern.variable}`}>
        <ClerkProvider
          signInUrl="/sign-in"
          signUpUrl="/sign-up"
          appearance={{
            options: {
              showOptionalFields: false,
              socialButtonsPlacement: "bottom",
              socialButtonsVariant: "blockButton",
            },
          }}
          localization={{
            signIn: {
              start: {
                title: "Sign in to AVELUNE",
                subtitle: "Welcome back! Please sign in to continue",
                actionText: "Don’t have an account?",
              },
            },
            signUp: {
              start: {
                title: "Create your account",
                subtitle: "Welcome! Please fill in the details to get started.",
                actionText: "Already have an account?",
              },
            },
            formFieldLabel__emailAddress: "Email address",
            formFieldLabel__emailAddress_username:
              "Email address or username",
            formFieldLabel__password: "Password",
          }}
        >
          <CartProvider>{children}</CartProvider>
        </ClerkProvider>
      </body>
    </html>
  );
}
