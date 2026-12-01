
import CartPageContent from "@/components/cart/CartPageContent";
import { getStorefrontSettings } from "@/lib/store-settings";
import { getStoreExchangeRate } from "@/lib/exchange-rate";

export const instant = false;

export default async function CartPage() {
  const [settings, exchangeRate] = await Promise.all([
    getStorefrontSettings(),
    getStoreExchangeRate(),
  ]);

  return (
    <CartPageContent
      settings={settings}
      exchangeRate={exchangeRate}
    />
  );
}
