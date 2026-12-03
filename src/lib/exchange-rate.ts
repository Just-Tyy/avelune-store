
import { sql } from "@/lib/db";

import type { StoreExchangeRate } from "@/lib/currency-conversion";

export {
  convertCurrency,
  convertToNGN,
} from "@/lib/currency-conversion";

export type { StoreExchangeRate } from "@/lib/currency-conversion";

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

function normalizeCurrency(currency: string): string {
  return currency.trim().toUpperCase();
}

function mapExchangeRateRow(
  row: ExchangeRateRow,
): StoreExchangeRate {
  const referenceRate = Number(row.reference_rate);
  const bufferPercent = Number(row.buffer_percent);
  const effectiveRate = Number(row.effective_rate);

  if (
    !Number.isFinite(referenceRate) ||
    referenceRate <= 0 ||
    !Number.isFinite(bufferPercent) ||
    bufferPercent < 0 ||
    bufferPercent > 100 ||
    !Number.isFinite(effectiveRate) ||
    effectiveRate <= 0
  ) {
    throw new Error(
      `The saved exchange rate for ${row.base_currency}/${row.quote_currency} is invalid.`,
    );
  }

  return {
    baseCurrency: normalizeCurrency(row.base_currency),
    quoteCurrency: normalizeCurrency(row.quote_currency),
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

export async function getStoreExchangeRate(
  baseCurrency = "USD",
  quoteCurrency = "NGN",
): Promise<StoreExchangeRate> {
  const base = normalizeCurrency(baseCurrency);
  const quote = normalizeCurrency(quoteCurrency);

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
    WHERE base_currency = ${base}
      AND quote_currency = ${quote}
    LIMIT 1
  `;

  if (!rows.length) {
    throw new Error(
      `The store exchange rate for ${base} to ${quote} has not been configured.`,
    );
  }

  return mapExchangeRateRow(
    rows[0] as unknown as ExchangeRateRow,
  );
}

export async function getStoreExchangeRates(): Promise<
  StoreExchangeRate[]
> {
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
    ORDER BY base_currency, quote_currency
  `;

  return (rows as unknown as ExchangeRateRow[]).map(
    mapExchangeRateRow,
  );
}
