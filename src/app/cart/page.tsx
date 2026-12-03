
import CartPageContent from "@/components/cart/CartPageContent";

import { getStorefrontSettings } from "@/lib/store-settings";
import { getStoreExchangeRates } from "@/lib/exchange-rate";
import { getCustomerCurrencyContext } from "@/lib/store-currency";

export const instant = false;

export default async function CartPage() {
  const [settings, exchangeRates, currencyContext] =
    await Promise.all([
      getStorefrontSettings(),
      getStoreExchangeRates(),
      getCustomerCurrencyContext(),
    ]);

  return (
    <CartPageContent
      settings={settings}
      exchangeRates={exchangeRates}
      displayCurrency={currencyContext.displayCurrency}
    />
  );
}
