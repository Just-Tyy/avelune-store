
import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export default clerkMiddleware(async (_auth, request: NextRequest) => {
  const requestHeaders = new Headers(request.headers);

  const country = request.headers
    .get("x-vercel-ip-country")
    ?.trim()
    .toUpperCase();

  if (country && /^[A-Z]{2}$/.test(country)) {
    requestHeaders.set("x-avelune-country", country);
  } else {
    requestHeaders.delete("x-avelune-country");
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    "/__clerk/(.*)",
  ],
};
