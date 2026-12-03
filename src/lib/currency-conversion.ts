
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

function normalizeCurrency(currency: string): string {
  return currency.trim().toUpperCase();
}

function roundCurrencyAmount(amount: number): number {
  return Math.round((amount + Number.EPSILON) * 100) / 100;
}

/**
 * Builds conversion rates relative to USD.
 * Effective rates already include their configured buffers.
 */
function buildUsdRateMap(
  exchangeRates: StoreExchangeRate[],
): Map<string, number> {
  const rates = new Map<string, number>([["USD", 1]]);

  for (const rate of exchangeRates) {
    const base = normalizeCurrency(rate.baseCurrency);
    const quote = normalizeCurrency(rate.quoteCurrency);

    if (base !== "USD") continue;

    if (
      !Number.isFinite(rate.effectiveRate) ||
      rate.effectiveRate <= 0
    ) {
      throw new Error(
        `Invalid effective exchange rate for USD to ${quote}.`,
      );
    }

    rates.set(quote, rate.effectiveRate);
  }

  return rates;
}

/**
 * Converts between configured currencies.
 * Supports USD, NGN, GBP and EUR when the required USD pairs exist.
 */
export function convertCurrency(
  amount: number,
  sourceCurrency: string,
  targetCurrency: string,
  exchangeRates: StoreExchangeRate[],
): number {
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error("Invalid amount supplied for currency conversion.");
  }

  const source = normalizeCurrency(sourceCurrency);
  const target = normalizeCurrency(targetCurrency);

  if (!source || !target) {
    throw new Error(
      "A valid source and target currency are required.",
    );
  }

  if (source === target) {
    return roundCurrencyAmount(amount);
  }

  const usdRates = buildUsdRateMap(exchangeRates);

  const sourceRate = usdRates.get(source);
  const targetRate = usdRates.get(target);

  if (!sourceRate) {
    throw new Error(
      `Currency conversion from ${source} is not supported.`,
    );
  }

  if (!targetRate) {
    throw new Error(
      `Currency conversion to ${target} is not supported.`,
    );
  }

  const amountInUSD = amount / sourceRate;

  return roundCurrencyAmount(amountInUSD * targetRate);
}

/**
 * Backward-compatible NGN conversion.
 */
export function convertToNGN(
  amount: number,
  sourceCurrency: string,
  exchangeRate: StoreExchangeRate,
): number {
  return convertCurrency(
    amount,
    sourceCurrency,
    "NGN",
    [exchangeRate],
  );
}
