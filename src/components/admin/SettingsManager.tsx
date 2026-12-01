
"use client";

import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
} from "react";

import {
  Building2,
  Globe2,
  Share2,
  UserRound,
  ShieldCheck,
  Save,
  CheckCircle2,
  AlertCircle,
  Store,
  LockKeyhole,
  Bell,
  ImagePlus,
  X,
  RotateCcw,
} from "lucide-react";

import {
  saveAdminPreferences,
  saveStoreSettings,
  restorePreviousLogo,
  type ActionResult,
  type StoreSettingsInput,
  type PreferencesInput,
} from "@/app/admin/settings/actions";

import type { AdminRole } from "@/lib/admin/authorization";

export type StoreSettings = StoreSettingsInput;

export type AdminPreferences = {
  theme_mode: "light" | "dark" | "system";
  dashboard_preferences: Record<string, unknown>;
  notify_new_orders: boolean;
  notify_order_updates: boolean;
  notify_low_stock: boolean;
  notify_customer_activity: boolean;
};

type Profile = {
  name: string;
  email: string;
  imageUrl: string;
};

type SettingsManagerProps = {
  role: AdminRole;
  storeSettings: StoreSettings;
  previousLogoUrl: string;
  preferences: AdminPreferences;
  profile: Profile;
};

type SectionId =
  | "general"
  | "regional"
  | "social"
  | "profile"
  | "notifications"
  | "security";

const sections: {
  id: SectionId;
  label: string;
  description: string;
  icon: typeof Building2;
  group: string;
}[] = [
  {
    id: "general",
    label: "Store general",
    description: "Your store identity and contact details",
    icon: Building2,
    group: "STORE",
  },
  {
    id: "regional",
    label: "Regional",
    description: "Location, currency and time zone",
    icon: Globe2,
    group: "STORE",
  },
  {
    id: "social",
    label: "Social links",
    description: "Your brand's social destinations",
    icon: Share2,
    group: "STORE",
  },
  {
    id: "profile",
    label: "Admin profile",
    description: "Your administrator account details",
    icon: UserRound,
    group: "PERSONAL",
  },
  {
    id: "notifications",
    label: "Notifications",
    description: "Choose which updates you receive",
    icon: Bell,
    group: "PERSONAL",
  },
  {
    id: "security",
    label: "Security",
    description: "Authentication and account protection",
    icon: ShieldCheck,
    group: "PERSONAL",
  },
];

function normalizeStoreSettings(
  settings: StoreSettings
): StoreSettings {
  return {
    ...settings,
    store_name: settings.store_name ?? "",
    support_email: settings.support_email ?? "",
    support_phone: settings.support_phone ?? "",
    logo_url: settings.logo_url ?? "",
    store_description: settings.store_description ?? "",
    country_code: settings.country_code || "NG",
    currency_code: settings.currency_code || "NGN",
    timezone: settings.timezone || "Africa/Lagos",
    city: settings.city ?? "",
    state_region: settings.state_region ?? "",
    postal_code: settings.postal_code ?? "",
    address_line: settings.address_line ?? "",
    instagram_url: settings.instagram_url ?? "",
    pinterest_url: settings.pinterest_url ?? "",
    facebook_url: settings.facebook_url ?? "",
    tiktok_url: settings.tiktok_url ?? "",
  };
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  hint,
  disabled = false,
  inputClassName,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  hint?: string;
  disabled?: boolean;
  inputClassName?: string;
}) {
  return (
    <label className="settings-field">
      <span className="settings-field-label">{label}</span>

      <input
        className={inputClassName}
        type={type}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        disabled={disabled}
      />

      {hint && <small>{hint}</small>}
    </label>
  );
}

function TextAreaField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  disabled = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  disabled?: boolean;
}) {
  return (
    <label className="settings-field">
      <span className="settings-field-label">{label}</span>

      <textarea
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={4}
        disabled={disabled}
      />

      {hint && <small>{hint}</small>}
    </label>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="settings-section-heading">
      <span>{eyebrow}</span>
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  );
}

function SaveButton({
  saving,
  children = "Save changes",
}: {
  saving: boolean;
  children?: ReactNode;
}) {
  return (
    <button
      type="submit"
      className="settings-primary-button"
      disabled={saving}
    >
      <Save size={15} />
      {saving ? "Saving..." : children}
    </button>
  );
}

function Feedback({
  result,
}: {
  result: ActionResult | null;
}) {
  if (!result) return null;

  return (
    <div
      className={`settings-feedback ${
        result.success ? "is-success" : "is-error"
      }`}
      role="status"
    >
      {result.success ? (
        <CheckCircle2 size={16} />
      ) : (
        <AlertCircle size={16} />
      )}

      <span>{result.success ? result.message : result.error}</span>
    </div>
  );
}

function ToggleRow({
  title,
  description,
  checked,
  onChange,
}: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="settings-toggle-row">
      <div className="settings-toggle-copy">
        <strong>{title}</strong>
        <span>{description}</span>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        className={`settings-switch ${checked ? "is-on" : ""}`}
        onClick={() => onChange(!checked)}
      >
        <span />
      </button>
    </div>
  );
}

export default function SettingsManager({
  role,
  storeSettings,
  previousLogoUrl,
  preferences,
  profile,
}: SettingsManagerProps) {
  const [activeSection, setActiveSection] =
    useState<SectionId>("general");

  const [store, setStore] = useState<StoreSettings>(() =>
    normalizeStoreSettings(storeSettings)
  );

  const [notifications, setNotifications] =
    useState<PreferencesInput>({
      notify_new_orders: preferences.notify_new_orders,
      notify_order_updates: preferences.notify_order_updates,
      notify_low_stock: preferences.notify_low_stock,
      notify_customer_activity:
        preferences.notify_customer_activity,
    });

  const [storeSaving, setStoreSaving] = useState(false);
  const [preferencesSaving, setPreferencesSaving] =
    useState(false);

  const [storeResult, setStoreResult] =
    useState<ActionResult | null>(null);

  const [preferencesResult, setPreferencesResult] =
    useState<ActionResult | null>(null);

  // Cloudinary logo uploader state
  const logoInputRef = useRef<HTMLInputElement>(null);

  const [logoPreviewUrl, setLogoPreviewUrl] = useState(
    storeSettings.logo_url ?? ""
  );

  // Persistent logo backup state supplied by the server.
  const [savedLogoUrl, setSavedLogoUrl] = useState(
    storeSettings.logo_url ?? ""
  );

  const [previousLogoPreviewUrl, setPreviousLogoPreviewUrl] =
    useState(previousLogoUrl ?? "");

  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isRestoringLogo, setIsRestoringLogo] = useState(false);
  const [logoPreviewFailed, setLogoPreviewFailed] = useState(false);

  const canManageStore =
    role === "owner" || role === "admin";

  useEffect(() => {
    const savedTheme = preferences.theme_mode;

    if (
      savedTheme === "light" ||
      savedTheme === "dark" ||
      savedTheme === "system"
    ) {
      try {
        localStorage.setItem("avelune-admin-theme", savedTheme);

        window.dispatchEvent(
          new CustomEvent("avelune-admin-theme-change", {
            detail: { theme: savedTheme },
          })
        );
      } catch {
        // The settings page remains usable if local storage is unavailable.
      }
    }
  }, [preferences.theme_mode]);

  function updateStore(
    key: keyof StoreSettings,
    value: string
  ) {
    setStore((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleLogoSelect(
    event: ChangeEvent<HTMLInputElement>
  ) {
    const input = event.currentTarget;
    const file = input.files?.[0];

    if (!file) return;

    if (!canManageStore) {
      input.value = "";
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setStoreResult({
        success: false,
        error: "Choose a JPG, PNG or WebP image.",
      });

      input.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setStoreResult({
        success: false,
        error: "Logo image must not exceed 5 MB.",
      });

      input.value = "";
      return;
    }

    const previousLogo = logoPreviewUrl;
    const localPreview = URL.createObjectURL(file);

    setLogoPreviewUrl(localPreview);
    setLogoPreviewFailed(false);
    setIsUploadingLogo(true);
    setStoreResult(null);

    try {
      const signatureResponse = await fetch(
        "/api/admin/settings/upload-signature",
        {
          method: "POST",
        }
      );

      const signatureData = await signatureResponse.json();

      if (!signatureResponse.ok) {
        throw new Error(
          signatureData.error ||
            "Could not authorise logo upload."
        );
      }

      const uploadData = new FormData();

      uploadData.append("file", file);
      uploadData.append("api_key", signatureData.apiKey);
      uploadData.append(
        "timestamp",
        String(signatureData.timestamp)
      );
      uploadData.append("folder", signatureData.folder);
      uploadData.append("signature", signatureData.signature);

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${signatureData.cloudName}/image/upload`,
        {
          method: "POST",
          body: uploadData,
        }
      );

      const result = await response.json();

      if (!response.ok || !result.secure_url) {
        throw new Error(
          result.error?.message || "Logo upload failed."
        );
      }

      setStore((current) => ({
        ...current,
        logo_url: result.secure_url,
      }));

      setLogoPreviewUrl(result.secure_url);
      setLogoPreviewFailed(false);
    } catch (error) {
      setLogoPreviewUrl(previousLogo ?? "");

      setStoreResult({
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Could not upload the logo. Please try again.",
      });
    } finally {
      URL.revokeObjectURL(localPreview);
      setIsUploadingLogo(false);
      input.value = "";
    }
  }

  function handleLogoRemove() {
    if (
      !canManageStore ||
      isUploadingLogo ||
      isRestoringLogo
    ) {
      return;
    }

    setStore((current) => ({
      ...current,
      logo_url: "",
    }));

    setLogoPreviewUrl("");
    setLogoPreviewFailed(false);
    setStoreResult(null);
  }

  async function handleRestorePreviousLogo() {
    if (
      !canManageStore ||
      isUploadingLogo ||
      storeSaving ||
      isRestoringLogo ||
      !previousLogoPreviewUrl
    ) {
      return;
    }

    setIsRestoringLogo(true);
    setStoreResult(null);

    try {
      const result = await restorePreviousLogo();

      if (!result.success) {
        setStoreResult(result);
        return;
      }

      // The previously active logo becomes the next backup.
      setPreviousLogoPreviewUrl(savedLogoUrl);
      setSavedLogoUrl(previousLogoPreviewUrl);

      setStore((current) => ({
        ...current,
        logo_url: previousLogoPreviewUrl,
      }));

      setLogoPreviewUrl(previousLogoPreviewUrl);
      setLogoPreviewFailed(false);

      setStoreResult(result);
    } catch {
      setStoreResult({
        success: false,
        error: "Unable to restore the previous logo. Please try again.",
      });
    } finally {
      setIsRestoringLogo(false);
    }
  }

  async function handleStoreSave(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !canManageStore ||
      storeSaving ||
      isUploadingLogo ||
      isRestoringLogo
    ) {
      return;
    }

    setStoreSaving(true);
    setStoreResult(null);

    try {
      const result = await saveStoreSettings(store);

      if (result.success) {
        if (savedLogoUrl !== store.logo_url) {
          setPreviousLogoPreviewUrl(savedLogoUrl);
          setSavedLogoUrl(store.logo_url);
        }
      }

      setStoreResult(result);
    } catch {
      setStoreResult({
        success: false,
        error: "Unable to save store settings. Please try again.",
      });
    } finally {
      setStoreSaving(false);
    }
  }

  async function handlePreferencesSave(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (preferencesSaving) return;

    setPreferencesSaving(true);
    setPreferencesResult(null);

    try {
      const result = await saveAdminPreferences(notifications);
      setPreferencesResult(result);
    } catch {
      setPreferencesResult({
        success: false,
        error: "Unable to save preferences. Please try again.",
      });
    } finally {
      setPreferencesSaving(false);
    }
  }

  const activeSectionInfo = sections.find(
    (section) => section.id === activeSection
  );

  return (
    <div className="settings-page">
      <div className="settings-page-header">
        <div>
          <div className="settings-breadcrumb">
            <span>WORKSPACE</span>
            <span>/</span>
            <strong>SETTINGS</strong>
          </div>

          <h1>Settings</h1>

          <p>
            Manage your store configuration and personal workspace
            preferences.
          </p>
        </div>

        <div className="settings-access-label">
          <span className="settings-access-indicator" />
          {role.replace("_", " ").toUpperCase()}
        </div>
      </div>

      <div className="settings-layout">
        <aside className="settings-navigation">
          {(["STORE", "PERSONAL"] as const).map((group) => (
            <div className="settings-nav-group" key={group}>
              <span className="settings-nav-group-label">
                {group}
              </span>

              {sections
                .filter((section) => section.group === group)
                .map((section) => {
                  const Icon = section.icon;

                  return (
                    <button
                      key={section.id}
                      type="button"
                      className={`settings-nav-item ${
                        activeSection === section.id
                          ? "is-active"
                          : ""
                      }`}
                      onClick={() => {
                        setActiveSection(section.id);
                        setStoreResult(null);
                        setPreferencesResult(null);
                      }}
                      aria-current={
                        activeSection === section.id
                          ? "page"
                          : undefined
                      }
                    >
                      <Icon size={17} strokeWidth={1.7} />

                      <span>
                        <strong>{section.label}</strong>
                        <small>{section.description}</small>
                      </span>
                    </button>
                  );
                })}
            </div>
          ))}

          <div className="settings-nav-footer">
            <span>AVELUNE</span>
            <small>ADMINISTRATION SETTINGS</small>
          </div>
        </aside>

        <section className="settings-content">
          <div className="settings-content-top">
            <div>
              <span>{activeSectionInfo?.group}</span>
              <h2>{activeSectionInfo?.label}</h2>
            </div>

            <Store size={19} />
          </div>

          {activeSection === "general" && (
            <form
              className="settings-form"
              onSubmit={handleStoreSave}
            >
              <SectionHeading
                eyebrow="STORE IDENTITY"
                title="General information"
                description="Define how AVELUNE is identified and how customers can reach your store."
              />

              {!canManageStore && (
                <div className="settings-permission-note">
                  <LockKeyhole size={16} />

                  <span>
                    You can view store settings, but only an owner or
                    admin can make changes.
                  </span>
                </div>
              )}

              <div className="settings-form-grid">
                <Field
                  label="Store name"
                  value={store.store_name}
                  onChange={(value) =>
                    updateStore("store_name", value)
                  }
                  placeholder="AVELUNE"
                  inputClassName="settings-brand-input"
                  disabled={!canManageStore}
                />

                <Field
                  label="Support email"
                  value={store.support_email}
                  onChange={(value) =>
                    updateStore("support_email", value)
                  }
                  placeholder="support@example.com"
                  type="email"
                  disabled={!canManageStore}
                />

                <Field
                  label="Support phone"
                  value={store.support_phone}
                  onChange={(value) =>
                    updateStore("support_phone", value)
                  }
                  placeholder="+234..."
                  type="tel"
                  disabled={!canManageStore}
                />
              </div>

              {/* Cloudinary store logo uploader */}
              <div className="settings-field settings-logo-field">
                <span className="settings-field-label">
                  Store logo
                </span>

                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={handleLogoSelect}
                  disabled={
                    !canManageStore ||
                    isUploadingLogo ||
                    isRestoringLogo
                  }
                />

                <div className="settings-logo-upload">
                  <div className="settings-logo-preview">
                    {logoPreviewUrl && !logoPreviewFailed ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logoPreviewUrl}
                        alt="Store logo preview"
                        onError={() =>
                          setLogoPreviewFailed(true)
                        }
                      />
                    ) : (
                      <div className="settings-logo-placeholder">
                        <ImagePlus size={25} />
                        <span>AVELUNE</span>
                      </div>
                    )}
                  </div>

                  <div className="settings-logo-actions">
                    <strong>
                      {logoPreviewUrl
                        ? "Store logo uploaded"
                        : "Upload your store logo"}
                    </strong>

                    <small>
                      JPG, PNG or WebP · Maximum 5 MB
                    </small>

                    <div className="settings-logo-buttons">
                      <button
                        type="button"
                        className="settings-primary-button"
                        disabled={
                          !canManageStore ||
                          isUploadingLogo ||
                          storeSaving ||
                          isRestoringLogo
                        }
                        onClick={() =>
                          logoInputRef.current?.click()
                        }
                      >
                        <ImagePlus size={15} />

                        {isUploadingLogo
                          ? "Uploading..."
                          : logoPreviewUrl
                            ? "Replace logo"
                            : "Choose logo"}
                      </button>

                      {previousLogoPreviewUrl && (
                        <button
                          type="button"
                          className="settings-logo-restore"
                          disabled={
                            !canManageStore ||
                            isUploadingLogo ||
                            storeSaving ||
                            isRestoringLogo
                          }
                          onClick={handleRestorePreviousLogo}
                        >
                          <RotateCcw size={15} />

                          {isRestoringLogo
                            ? "Restoring..."
                            : "Restore previous logo"}
                        </button>
                      )}

                      {logoPreviewUrl && (
                        <button
                          type="button"
                          className="settings-logo-remove"
                          disabled={
                            !canManageStore ||
                            isUploadingLogo ||
                            storeSaving ||
                            isRestoringLogo
                          }
                          onClick={handleLogoRemove}
                        >
                          <X size={15} />
                          Remove
                        </button>
                      )}
                    </div>

                    {isUploadingLogo && (
                      <small>
                        Uploading your logo to Cloudinary...
                      </small>
                    )}

                    {isRestoringLogo && (
                      <small>
                        Restoring your previous saved logo...
                      </small>
                    )}
                  </div>
                </div>
              </div>

              <TextAreaField
                label="Store description"
                value={store.store_description}
                onChange={(value) =>
                  updateStore("store_description", value)
                }
                placeholder="A short description of your brand..."
                hint="This can be used in store metadata and brand information."
                disabled={!canManageStore}
              />

              <div className="settings-form-footer">
                <Feedback result={storeResult} />

                {canManageStore && (
                  <SaveButton
                    saving={
                      storeSaving ||
                      isUploadingLogo ||
                      isRestoringLogo
                    }
                  />
                )}
              </div>
            </form>
          )}

          {activeSection === "regional" && (
            <form
              className="settings-form"
              onSubmit={handleStoreSave}
            >
              <SectionHeading
                eyebrow="STORE LOCATION"
                title="Regional settings"
                description="Set the location and regional conventions used by your store."
              />

              <div className="settings-form-grid">
                <Field
                  label="Country code"
                  value={store.country_code}
                  onChange={(value) =>
                    updateStore("country_code", value.toUpperCase())
                  }
                  placeholder="NG"
                  disabled={!canManageStore}
                  hint="Two-letter ISO country code."
                />

                <Field
                  label="Currency code"
                  value={store.currency_code}
                  onChange={(value) =>
                    updateStore("currency_code", value.toUpperCase())
                  }
                  placeholder="NGN"
                  disabled={!canManageStore}
                  hint="Three-letter currency code."
                />

                <Field
                  label="Time zone"
                  value={store.timezone}
                  onChange={(value) =>
                    updateStore("timezone", value)
                  }
                  placeholder="Africa/Lagos"
                  disabled={!canManageStore}
                  hint="Use an IANA time zone identifier."
                />

                <Field
                  label="City"
                  value={store.city}
                  onChange={(value) =>
                    updateStore("city", value)
                  }
                  placeholder="Lagos"
                  disabled={!canManageStore}
                />

                <Field
                  label="State / Region"
                  value={store.state_region}
                  onChange={(value) =>
                    updateStore("state_region", value)
                  }
                  placeholder="Lagos State"
                  disabled={!canManageStore}
                />

                <Field
                  label="Postal code"
                  value={store.postal_code}
                  onChange={(value) =>
                    updateStore("postal_code", value)
                  }
                  placeholder="Postal code"
                  disabled={!canManageStore}
                />
              </div>

              <Field
                label="Address"
                value={store.address_line}
                onChange={(value) =>
                  updateStore("address_line", value)
                }
                placeholder="Street address"
                disabled={!canManageStore}
              />

              <div className="settings-form-footer">
                <Feedback result={storeResult} />

                {canManageStore && (
                  <SaveButton saving={storeSaving} />
                )}
              </div>
            </form>
          )}

          {activeSection === "social" && (
            <form
              className="settings-form"
              onSubmit={handleStoreSave}
            >
              <SectionHeading
                eyebrow="BRAND PRESENCE"
                title="Social links"
                description="Connect your official social media profiles to your store."
              />

              <div className="settings-social-list">
                <div className="settings-social-item">
                  <Share2 size={19} />

                  <Field
                    label="Instagram"
                    value={store.instagram_url}
                    onChange={(value) =>
                      updateStore("instagram_url", value)
                    }
                    placeholder="https://instagram.com/yourbrand"
                    disabled={!canManageStore}
                  />
                </div>

                <div className="settings-social-item">
                  <Share2 size={19} />

                  <Field
                    label="Pinterest"
                    value={store.pinterest_url}
                    onChange={(value) =>
                      updateStore("pinterest_url", value)
                    }
                    placeholder="https://pinterest.com/yourbrand"
                    disabled={!canManageStore}
                  />
                </div>

                <div className="settings-social-item">
                  <Share2 size={19} />

                  <Field
                    label="Facebook"
                    value={store.facebook_url}
                    onChange={(value) =>
                      updateStore("facebook_url", value)
                    }
                    placeholder="https://facebook.com/yourbrand"
                    disabled={!canManageStore}
                  />
                </div>

                <div className="settings-social-item">
                  <Share2 size={19} />

                  <Field
                    label="TikTok"
                    value={store.tiktok_url}
                    onChange={(value) =>
                      updateStore("tiktok_url", value)
                    }
                    placeholder="https://tiktok.com/@yourbrand"
                    disabled={!canManageStore}
                  />
                </div>
              </div>

              <div className="settings-form-footer">
                <Feedback result={storeResult} />

                {canManageStore && (
                  <SaveButton saving={storeSaving} />
                )}
              </div>
            </form>
          )}

          {activeSection === "profile" && (
            <div className="settings-form">
              <SectionHeading
                eyebrow="YOUR ACCOUNT"
                title="Administrator profile"
                description="Your identity is managed by the secure authentication provider."
              />

              <div className="settings-profile-card">
                <div className="settings-profile-avatar">
                  {profile.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={profile.imageUrl} alt="" />
                  ) : (
                    <UserRound size={25} />
                  )}
                </div>

                <div>
                  <strong>{profile.name}</strong>
                  <span>{profile.email}</span>
                  <small>
                    {role.replace("_", " ").toUpperCase()}
                  </small>
                </div>
              </div>

              <div className="settings-profile-details">
                <div>
                  <span>FULL NAME</span>
                  <strong>{profile.name}</strong>
                </div>

                <div>
                  <span>EMAIL ADDRESS</span>
                  <strong>{profile.email}</strong>
                </div>

                <div>
                  <span>ADMINISTRATOR ROLE</span>
                  <strong>
                    {role.replace("_", " ").toUpperCase()}
                  </strong>
                </div>

                <div>
                  <span>ACCOUNT PROVIDER</span>
                  <strong>Clerk</strong>
                </div>
              </div>

              <div className="settings-information-note">
                <LockKeyhole size={17} />

                <p>
                  Your name and email are managed through Clerk.
                  AVELUNE does not store a separate administrator
                  password or duplicate your authentication details.
                </p>
              </div>
            </div>
          )}

          {activeSection === "notifications" && (
            <form
              className="settings-form"
              onSubmit={handlePreferencesSave}
            >
              <SectionHeading
                eyebrow="PERSONAL PREFERENCES"
                title="Notifications"
                description="Choose the types of store activity you want to be notified about."
              />

              <div className="settings-toggle-list">
                <ToggleRow
                  title="New orders"
                  description="Receive updates when a new customer order is placed."
                  checked={notifications.notify_new_orders}
                  onChange={(checked) =>
                    setNotifications((current) => ({
                      ...current,
                      notify_new_orders: checked,
                    }))
                  }
                />

                <ToggleRow
                  title="Order updates"
                  description="Receive updates when order statuses change."
                  checked={notifications.notify_order_updates}
                  onChange={(checked) =>
                    setNotifications((current) => ({
                      ...current,
                      notify_order_updates: checked,
                    }))
                  }
                />

                <ToggleRow
                  title="Low stock alerts"
                  description="Stay informed when product inventory runs low."
                  checked={notifications.notify_low_stock}
                  onChange={(checked) =>
                    setNotifications((current) => ({
                      ...current,
                      notify_low_stock: checked,
                    }))
                  }
                />

                <ToggleRow
                  title="Customer activity"
                  description="Receive updates about relevant customer activity."
                  checked={notifications.notify_customer_activity}
                  onChange={(checked) =>
                    setNotifications((current) => ({
                      ...current,
                      notify_customer_activity: checked,
                    }))
                  }
                />
              </div>

              <div className="settings-notification-note">
                These are your personal notification preferences.
                They do not change the preferences of other
                administrators.
              </div>

              <div className="settings-form-footer">
                <Feedback result={preferencesResult} />
                <SaveButton saving={preferencesSaving} />
              </div>
            </form>
          )}

          {activeSection === "security" && (
            <div className="settings-form">
              <SectionHeading
                eyebrow="ACCOUNT PROTECTION"
                title="Security"
                description="Your administrator account uses Clerk for authentication and account security."
              />

              <div className="settings-security-card">
                <div className="settings-security-icon">
                  <ShieldCheck size={22} />
                </div>

                <div>
                  <strong>Authentication provider</strong>
                  <p>
                    Your account authentication is securely managed
                    by Clerk.
                  </p>
                </div>

                <span className="settings-security-status">
                  ACTIVE
                </span>
              </div>

              <div className="settings-security-card">
                <div className="settings-security-icon">
                  <LockKeyhole size={22} />
                </div>

                <div>
                  <strong>Password management</strong>
                  <p>
                    Password changes and recovery are handled through
                    your Clerk account.
                  </p>
                </div>
              </div>

              <div className="settings-security-card">
                <div className="settings-security-icon">
                  <UserRound size={22} />
                </div>

                <div>
                  <strong>Administrator access</strong>
                  <p>
                    Your current AVELUNE role is{" "}
                    <strong>
                      {role.replace("_", " ").toUpperCase()}
                    </strong>
                    . Access is verified on the server for protected
                    settings operations.
                  </p>
                </div>
              </div>

              <div className="settings-information-note">
                <ShieldCheck size={17} />

                <p>
                  Never share your password or authentication codes.
                  AVELUNE administrators do not have access to your
                  password.
                </p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
