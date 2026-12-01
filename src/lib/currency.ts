
export function formatCurrency(
  amount: number,
  currencyCode = "NGN"
): string {
  const currency = currencyCode.trim().toUpperCase() || "NGN";

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount);
}
