
import { sql } from "@/lib/db";

export type StoreExchangeRate = {
  baseCurrency: string;
  quoteCurrency: string;
  referenceRate: number;
  bufferPercent: number;
  effectiveRate: number;
  source: string;
  sourceUrl: string | null;
  sourcePublishedAt: string | null;
  fetchedAt: string;
  manualOverride: boolean;
  manualOverrideNote: string | null;
};

type ExchangeRateRow = {
  base_currency: string;
  quote_currency: string;
  reference_rate: string | number;
  buffer_percent: string | number;
  effective_rate: string | number;
  source: string;
  source_url: string | null;
  source_published_at: string | null;
  fetched_at: string | Date;
  manual_override: boolean;
  manual_override_note: string | null;
};

export async function getStoreExchangeRate(): Promise<StoreExchangeRate> {
  const rows = await sql`
    SELECT
      base_currency,
      quote_currency,
      reference_rate::text,
      buffer_percent::text,
      effective_rate::text,
      source,
      source_url,
      source_published_at::text,
      fetched_at,
      manual_override,
      manual_override_note
    FROM public.store_exchange_rates
    WHERE id = 1
    LIMIT 1
  `;

  if (!rows.length) {
    throw new Error("The store exchange rate has not been configured.");
  }

  const row = rows[0] as unknown as ExchangeRateRow;

  const referenceRate = Number(row.reference_rate);
  const bufferPercent = Number(row.buffer_percent);
  const effectiveRate = Number(row.effective_rate);

  if (
    !Number.isFinite(referenceRate) ||
    referenceRate <= 0 ||
    !Number.isFinite(bufferPercent) ||
    bufferPercent < 0 ||
    !Number.isFinite(effectiveRate) ||
    effectiveRate <= 0
  ) {
    throw new Error("The saved store exchange rate is invalid.");
  }

  return {
    baseCurrency: row.base_currency,
    quoteCurrency: row.quote_currency,
    referenceRate,
    bufferPercent,
    effectiveRate,
    source: row.source,
    sourceUrl: row.source_url,
    sourcePublishedAt: row.source_published_at,
    fetchedAt: new Date(row.fetched_at).toISOString(),
    manualOverride: row.manual_override,
    manualOverrideNote: row.manual_override_note,
  };
}

/**
 * Converts a source-currency amount into NGN.
 * The original product price is never modified.
 */
export function convertToNGN(
  amount: number,
  sourceCurrency: string,
  exchangeRate: StoreExchangeRate
): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Invalid amount supplied for currency conversion.");
  }

  const currency = sourceCurrency.trim().toUpperCase();

  if (currency === "NGN") {
    return Math.round((amount + Number.EPSILON) * 100) / 100;
  }

  if (
    currency === exchangeRate.baseCurrency &&
    exchangeRate.quoteCurrency === "NGN"
  ) {
    return (
      Math.round(
        (amount * exchangeRate.effectiveRate + Number.EPSILON) * 100
      ) / 100
    );
  }

  throw new Error(
    `Currency conversion from ${currency} to NGN is not supported.`
  );
}
