
import { cookies, headers } from "next/headers";

export const CURRENCY_COOKIE_NAME = "avelune-currency";

export const SUPPORTED_CURRENCIES = [
  "NGN",
  "USD",
  "GBP",
  "EUR",
] as const;

export type DisplayCurrency =
  (typeof SUPPORTED_CURRENCIES)[number];

const COUNTRY_CURRENCY_MAP: Record<string, DisplayCurrency> = {
  NG: "NGN",
  US: "USD",
  GB: "GBP",

  // Eurozone countries
  AT: "EUR",
  BE: "EUR",
  BG: "EUR",
  HR: "EUR",
  CY: "EUR",
  EE: "EUR",
  FI: "EUR",
  FR: "EUR",
  DE: "EUR",
  GR: "EUR",
  IE: "EUR",
  IT: "EUR",
  LV: "EUR",
  LT: "EUR",
  LU: "EUR",
  MT: "EUR",
  NL: "EUR",
  PT: "EUR",
  SK: "EUR",
  SI: "EUR",
  ES: "EUR",
};

export type CustomerCurrencyContext = {
  displayCurrency: DisplayCurrency;
  countryCode: string | null;
  isManualOverride: boolean;
};

function isSupportedCurrency(
  value: string | undefined
): value is DisplayCurrency {
  return SUPPORTED_CURRENCIES.includes(
    value as DisplayCurrency
  );
}

export async function getCustomerCurrencyContext(): Promise<
  CustomerCurrencyContext
> {
  const cookieStore = await cookies();
  const requestHeaders = await headers();

  const savedCurrency = cookieStore.get(
    CURRENCY_COOKIE_NAME
  )?.value?.trim().toUpperCase();

  const countryCode =
    requestHeaders
      .get("x-avelune-country")
      ?.trim()
      .toUpperCase() || null;

  // A saved customer choice always takes priority.
  if (isSupportedCurrency(savedCurrency)) {
    return {
      displayCurrency: savedCurrency,
      countryCode,
      isManualOverride: true,
    };
  }

  // Otherwise, use the approximate detected country.
  const regionalCurrency = countryCode
    ? COUNTRY_CURRENCY_MAP[countryCode]
    : undefined;

  return {
    displayCurrency: regionalCurrency || "USD",
    countryCode,
    isManualOverride: false,
  };
}
