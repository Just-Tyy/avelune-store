
import { sql } from "@/lib/db";

export type StorefrontSettings = {
  store_name: string;
  store_description: string;
  logo_url: string | null;
  support_email: string | null;
  support_phone: string | null;
  country_code: string;
  currency_code: string;
  timezone: string;
  address_line: string | null;
  city: string | null;
  state_region: string | null;
  postal_code: string | null;
  instagram_url: string | null;
  pinterest_url: string | null;
  facebook_url: string | null;
  tiktok_url: string | null;
};

const defaults: StorefrontSettings = {
  store_name: "AVELUNE",
  store_description:
    "A different perspective on fashion. An expression of individuality.",
  logo_url: null,
  support_email: null,
  support_phone: null,
  country_code: "NG",
  currency_code: "NGN",
  timezone: "Africa/Lagos",
  address_line: null,
  city: null,
  state_region: null,
  postal_code: null,
  instagram_url: null,
  pinterest_url: null,
  facebook_url: null,
  tiktok_url: null,
};

export async function getStorefrontSettings(): Promise<StorefrontSettings> {
  const rows = await sql`
    SELECT
      store_name,
      store_description,
      logo_url,
      support_email,
      support_phone,
      country_code,
      currency_code,
      timezone,
      address_line,
      city,
      state_region,
      postal_code,
      instagram_url,
      pinterest_url,
      facebook_url,
      tiktok_url
    FROM public.store_settings
    WHERE id = 1
    LIMIT 1
  `;

  if (!rows.length) return defaults;

  const saved = rows[0] as Partial<StorefrontSettings>;

  return {
    ...defaults,
    ...saved,
    store_name: saved.store_name?.trim() || defaults.store_name,
    store_description:
      saved.store_description?.trim() || defaults.store_description,
    country_code:
      saved.country_code?.trim().toUpperCase() || defaults.country_code,
    currency_code:
      saved.currency_code?.trim().toUpperCase() || defaults.currency_code,
  };
}
