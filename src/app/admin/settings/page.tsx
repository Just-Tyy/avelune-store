
import { currentUser } from "@clerk/nextjs/server";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";
import SettingsManager, {
  type AdminPreferences,
  type StoreSettings,
} from "@/components/admin/SettingsManager";

import "./settings.css";

export const instant = false;

export default async function SettingsPage() {
  const admin = await requireAdmin();

  const [storeRows, preferenceRows, clerkUser] = await Promise.all([
    sql`
      SELECT
        store_name,
        store_description,
        logo_url,
        previous_logo_url,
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
    `,
    sql`
      SELECT
        theme_mode,
        dashboard_preferences,
        notify_new_orders,
        notify_order_updates,
        notify_low_stock,
        notify_customer_activity
      FROM public.admin_preferences
      WHERE clerk_user_id = ${admin.clerkUserId}
      LIMIT 1
    `,
    currentUser(),
  ]);

  const storeSettings = (
    storeRows[0] ?? {
      store_name: "AVELUNE",
      store_description: "",
      logo_url: "",
      previous_logo_url: "",
      support_email: "",
      support_phone: "",
      country_code: "",
      currency_code: "",
      timezone: "",
      address_line: "",
      city: "",
      state_region: "",
      postal_code: "",
      instagram_url: "",
      pinterest_url: "",
      facebook_url: "",
      tiktok_url: "",
    }
  ) as StoreSettings & {
    previous_logo_url: string | null;
  };

  const preferenceRecord = preferenceRows[0] as
    | AdminPreferences
    | undefined;

  const preferences: AdminPreferences = preferenceRecord ?? {
    theme_mode: "system",
    dashboard_preferences: {},
    notify_new_orders: true,
    notify_order_updates: true,
    notify_low_stock: true,
    notify_customer_activity: false,
  };

  const profile = {
    name:
      [clerkUser?.firstName, clerkUser?.lastName]
        .filter(Boolean)
        .join(" ") ||
      clerkUser?.username ||
      "Administrator",
    email:
      clerkUser?.primaryEmailAddress?.emailAddress ??
      "No primary email available",
    imageUrl: clerkUser?.imageUrl ?? "",
  };

  return (
    <SettingsManager
      role={admin.role}
      storeSettings={storeSettings}
      previousLogoUrl={storeSettings.previous_logo_url ?? ""}
      preferences={preferences}
      profile={profile}
    />
  );
}
