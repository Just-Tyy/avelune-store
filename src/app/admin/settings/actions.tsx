
"use server";

import { clerkClient } from "@clerk/nextjs/server";
import { revalidatePath } from "next/cache";

import {
  requireAdmin,
  type AdminRole,
} from "@/lib/admin/authorization";
import { sql } from "@/lib/db";

export type ActionResult =
  | { success: true; message: string }
  | { success: false; error: string };

export type StoreSettingsInput = {
  store_name: string;
  store_description: string;
  logo_url: string;
  support_email: string;
  support_phone: string;
  country_code: string;
  currency_code: string;
  timezone: string;
  address_line: string;
  city: string;
  state_region: string;
  postal_code: string;
  instagram_url: string;
  pinterest_url: string;
  facebook_url: string;
  tiktok_url: string;
};

export type PreferencesInput = {
  notify_new_orders: boolean;
  notify_order_updates: boolean;
  notify_low_stock: boolean;
  notify_customer_activity: boolean;
};

export type StaffRole = "admin" | "editor" | "inventory_manager";

export type TeamMember = {
  clerkUserId: string;
  name: string;
  email: string;
  imageUrl: string;
  role: AdminRole;
  isActive: boolean;
};

export type PendingInvitation = {
  id: string;
  email: string;
  role: StaffRole;
  status: string;
  createdAt: string;
};

export type TeamAccessData =
  | {
      success: true;
      staff: TeamMember[];
      invitations: PendingInvitation[];
    }
  | {
      success: false;
      error: string;
    };

const STORE_MANAGEMENT_ROLES: AdminRole[] = [
  "owner",
  "admin",
];

const ASSIGNABLE_STAFF_ROLES: StaffRole[] = [
  "admin",
  "editor",
  "inventory_manager",
];

function clean(value: unknown, maxLength = 2000): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function validEmail(value: string): boolean {
  if (!value) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function validUrl(value: string): boolean {
  if (!value) return true;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  } catch {
    return false;
  }
}

function hasStorePermission(role: AdminRole): boolean {
  return STORE_MANAGEMENT_ROLES.includes(role);
}

function isStaffRole(role: unknown): role is StaffRole {
  return (
    typeof role === "string" &&
    ASSIGNABLE_STAFF_ROLES.includes(role as StaffRole)
  );
}

function refreshStorePaths() {
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");
}

function refreshTeamPaths() {
  revalidatePath("/admin/settings");
  revalidatePath("/admin");
}

async function requireOwnerAccess(): Promise<boolean> {
  const admin = await requireAdmin();
  return admin.role === "owner";
}

// -----------------------------------------------------
// STORE SETTINGS
// -----------------------------------------------------

export async function saveStoreSettings(
  input: StoreSettingsInput
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();

    if (!hasStorePermission(admin.role)) {
      return {
        success: false,
        error: "You do not have permission to manage store settings.",
      };
    }

    const values: StoreSettingsInput = {
      store_name: clean(input.store_name, 150),
      store_description: clean(input.store_description, 5000),
      logo_url: clean(input.logo_url, 2000),
      support_email: clean(input.support_email, 255),
      support_phone: clean(input.support_phone, 50),
      country_code: clean(input.country_code, 2).toUpperCase(),
      currency_code: clean(input.currency_code, 3).toUpperCase(),
      timezone: clean(input.timezone, 100),
      address_line: clean(input.address_line, 500),
      city: clean(input.city, 150),
      state_region: clean(input.state_region, 150),
      postal_code: clean(input.postal_code, 30),
      instagram_url: clean(input.instagram_url, 2000),
      pinterest_url: clean(input.pinterest_url, 2000),
      facebook_url: clean(input.facebook_url, 2000),
      tiktok_url: clean(input.tiktok_url, 2000),
    };

    if (!values.store_name) {
      return {
        success: false,
        error: "Store name is required.",
      };
    }

    if (!validEmail(values.support_email)) {
      return {
        success: false,
        error: "Enter a valid support email address.",
      };
    }

    const urlFields = [
      ["Logo URL", values.logo_url],
      ["Instagram URL", values.instagram_url],
      ["Pinterest URL", values.pinterest_url],
      ["Facebook URL", values.facebook_url],
      ["TikTok URL", values.tiktok_url],
    ] as const;

    for (const [label, value] of urlFields) {
      if (!validUrl(value)) {
        return {
          success: false,
          error: `${label} must be a valid HTTP or HTTPS URL.`,
        };
      }
    }

    if (
      values.country_code &&
      !/^[A-Z]{2}$/.test(values.country_code)
    ) {
      return {
        success: false,
        error: "Country code must contain two letters.",
      };
    }

    if (
      values.currency_code &&
      !/^[A-Z]{3}$/.test(values.currency_code)
    ) {
      return {
        success: false,
        error: "Currency code must contain three letters.",
      };
    }

    await sql`
      INSERT INTO public.store_settings (
        id,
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
        tiktok_url,
        updated_at
      )
      VALUES (
        1,
        ${values.store_name},
        ${values.store_description || null},
        ${values.logo_url || null},
        NULL,
        ${values.support_email || null},
        ${values.support_phone || null},
        ${values.country_code || null},
        ${values.currency_code || null},
        ${values.timezone || null},
        ${values.address_line || null},
        ${values.city || null},
        ${values.state_region || null},
        ${values.postal_code || null},
        ${values.instagram_url || null},
        ${values.pinterest_url || null},
        ${values.facebook_url || null},
        ${values.tiktok_url || null},
        NOW()
      )
      ON CONFLICT (id)
      DO UPDATE SET
        store_name = EXCLUDED.store_name,
        store_description = EXCLUDED.store_description,

        previous_logo_url = CASE
          WHEN COALESCE(public.store_settings.logo_url, '') <>
               COALESCE(EXCLUDED.logo_url, '')
          THEN public.store_settings.logo_url
          ELSE public.store_settings.previous_logo_url
        END,

        logo_url = EXCLUDED.logo_url,
        support_email = EXCLUDED.support_email,
        support_phone = EXCLUDED.support_phone,
        country_code = EXCLUDED.country_code,
        currency_code = EXCLUDED.currency_code,
        timezone = EXCLUDED.timezone,
        address_line = EXCLUDED.address_line,
        city = EXCLUDED.city,
        state_region = EXCLUDED.state_region,
        postal_code = EXCLUDED.postal_code,
        instagram_url = EXCLUDED.instagram_url,
        pinterest_url = EXCLUDED.pinterest_url,
        facebook_url = EXCLUDED.facebook_url,
        tiktok_url = EXCLUDED.tiktok_url,
        updated_at = NOW()
    `;

    refreshStorePaths();

    return {
      success: true,
      message: "Store settings saved successfully.",
    };
  } catch (error) {
    console.error("saveStoreSettings error:", error);

    return {
      success: false,
      error: "Unable to save store settings. Please try again.",
    };
  }
}

// -----------------------------------------------------
// LOGO RESTORATION
// -----------------------------------------------------

export async function restorePreviousLogo(): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();

    if (!hasStorePermission(admin.role)) {
      return {
        success: false,
        error: "You do not have permission to restore the store logo.",
      };
    }

    const rows = await sql`
      UPDATE public.store_settings
      SET
        logo_url = previous_logo_url,
        previous_logo_url = logo_url,
        updated_at = NOW()
      WHERE id = 1
        AND previous_logo_url IS NOT NULL
        AND previous_logo_url <> ''
      RETURNING logo_url
    `;

    if (rows.length === 0) {
      return {
        success: false,
        error: "There is no previous logo available to restore.",
      };
    }

    refreshStorePaths();

    return {
      success: true,
      message: "Previous logo restored successfully.",
    };
  } catch (error) {
    console.error("restorePreviousLogo error:", error);

    return {
      success: false,
      error: "Unable to restore the previous logo. Please try again.",
    };
  }
}

// -----------------------------------------------------
// ADMIN PREFERENCES
// -----------------------------------------------------

export async function saveAdminPreferences(
  input: PreferencesInput
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();

    await sql`
      INSERT INTO public.admin_preferences (
        clerk_user_id,
        notify_new_orders,
        notify_order_updates,
        notify_low_stock,
        notify_customer_activity,
        updated_at
      )
      VALUES (
        ${admin.clerkUserId},
        ${Boolean(input.notify_new_orders)},
        ${Boolean(input.notify_order_updates)},
        ${Boolean(input.notify_low_stock)},
        ${Boolean(input.notify_customer_activity)},
        NOW()
      )
      ON CONFLICT (clerk_user_id)
      DO UPDATE SET
        notify_new_orders = EXCLUDED.notify_new_orders,
        notify_order_updates = EXCLUDED.notify_order_updates,
        notify_low_stock = EXCLUDED.notify_low_stock,
        notify_customer_activity = EXCLUDED.notify_customer_activity,
        updated_at = NOW()
    `;

    revalidatePath("/admin/settings");

    return {
      success: true,
      message: "Your preferences have been saved.",
    };
  } catch (error) {
    console.error("saveAdminPreferences error:", error);

    return {
      success: false,
      error: "Unable to save your preferences. Please try again.",
    };
  }
}

export async function saveThemePreference(
  themeMode: "light" | "dark" | "system"
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();

    if (!["light", "dark", "system"].includes(themeMode)) {
      return {
        success: false,
        error: "Invalid appearance preference.",
      };
    }

    await sql`
      INSERT INTO public.admin_preferences (
        clerk_user_id,
        theme_mode,
        updated_at
      )
      VALUES (
        ${admin.clerkUserId},
        ${themeMode},
        NOW()
      )
      ON CONFLICT (clerk_user_id)
      DO UPDATE SET
        theme_mode = EXCLUDED.theme_mode,
        updated_at = NOW()
    `;

    revalidatePath("/admin/settings");

    return {
      success: true,
      message: "Appearance preference saved.",
    };
  } catch (error) {
    console.error("saveThemePreference error:", error);

    return {
      success: false,
      error: "Unable to save appearance preference.",
    };
  }
}

// -----------------------------------------------------
// TEAM & ACCESS — OWNER ONLY
// -----------------------------------------------------

export async function getTeamAccessData(): Promise<TeamAccessData> {
  try {
    if (!(await requireOwnerAccess())) {
      return {
        success: false,
        error: "Only the store owner can view team access.",
      };
    }

    const [staffRows, invitationRows] = await Promise.all([
      sql`
        SELECT
          clerk_user_id,
          role,
          is_active
        FROM public.admin_users
        ORDER BY created_at ASC
      `,
      sql`
        SELECT
          id,
          email,
          role,
          status,
          created_at
        FROM public.admin_invitations
        WHERE status = 'pending'
        ORDER BY created_at DESC
      `,
    ]);

    const clerk = await clerkClient();

    const staff = await Promise.all(
      staffRows.map(async (row) => {
        const record = row as {
          clerk_user_id: string;
          role: AdminRole;
          is_active: boolean;
        };

        try {
          const user = await clerk.users.getUser(
            record.clerk_user_id
          );

          return {
            clerkUserId: record.clerk_user_id,
            name:
              [user.firstName, user.lastName]
                .filter(Boolean)
                .join(" ") ||
              user.username ||
              "Administrator",
            email:
              user.emailAddresses.find(
                (address) =>
                  address.id === user.primaryEmailAddressId
              )?.emailAddress ??
              user.emailAddresses[0]?.emailAddress ??
              "No email available",
            imageUrl: user.imageUrl ?? "",
            role: record.role,
            isActive: record.is_active,
          } satisfies TeamMember;
        } catch {
          return {
            clerkUserId: record.clerk_user_id,
            name: "Unavailable Clerk account",
            email: "Account details unavailable",
            imageUrl: "",
            role: record.role,
            isActive: record.is_active,
          } satisfies TeamMember;
        }
      })
    );

    const invitations: PendingInvitation[] =
      invitationRows.map((row) => {
        const record = row as {
          id: string;
          email: string;
          role: StaffRole;
          status: string;
          created_at: Date | string;
        };

        return {
          id: record.id,
          email: record.email,
          role: record.role,
          status: record.status,
          createdAt: new Date(
            record.created_at
          ).toISOString(),
        };
      });

    return {
      success: true,
      staff,
      invitations,
    };
  } catch (error) {
    console.error("getTeamAccessData error:", error);

    return {
      success: false,
      error: "Unable to load team access information.",
    };
  }
}

// -----------------------------------------------------
// INVITE STAFF
// -----------------------------------------------------

export async function inviteStaffMember(
  emailInput: string,
  roleInput: StaffRole
): Promise<ActionResult> {
  let invitationRecordId: string | null = null;

  try {
    const admin = await requireAdmin();

    if (admin.role !== "owner") {
      return {
        success: false,
        error: "Only the store owner can invite staff.",
      };
    }

    const email = clean(emailInput, 255).toLowerCase();

    if (!email || !validEmail(email)) {
      return {
        success: false,
        error: "Enter a valid email address.",
      };
    }

    if (!isStaffRole(roleInput)) {
      return {
        success: false,
        error: "Select a valid staff role.",
      };
    }

    const existingStaff = await sql`
      SELECT au.clerk_user_id
      FROM public.admin_users au
      INNER JOIN public.admin_invitations ai
        ON LOWER(ai.email) = LOWER(${email})
      WHERE ai.email IS NOT NULL
      LIMIT 1
    `;

    if (existingStaff.length > 0) {
      return {
        success: false,
        error: "This email is already associated with an invitation or staff record.",
      };
    }

    const existingInvitation = await sql`
      SELECT id
      FROM public.admin_invitations
      WHERE LOWER(email) = ${email}
        AND status = 'pending'
      LIMIT 1
    `;

    if (existingInvitation.length > 0) {
      return {
        success: false,
        error: "There is already a pending invitation for this email.",
      };
    }

    const inserted = await sql`
      INSERT INTO public.admin_invitations (
        email,
        role,
        invited_by_clerk_user_id,
        status
      )
      VALUES (
        ${email},
        ${roleInput},
        ${admin.clerkUserId},
        'pending'
      )
      RETURNING id
    `;

    invitationRecordId = String(inserted[0].id);

    const clerk = await clerkClient();

    const invitation =
      await clerk.invitations.createInvitation({
        emailAddress: email,
        notify: true,
        publicMetadata: {
          aveluneInvitationId: invitationRecordId,
        },
      });

    await sql`
      UPDATE public.admin_invitations
      SET
        clerk_invitation_id = ${invitation.id},
        updated_at = NOW()
      WHERE id = ${invitationRecordId}
        AND status = 'pending'
    `;

    refreshTeamPaths();

    return {
      success: true,
      message: `Invitation sent to ${email}.`,
    };
  } catch (error) {
    console.error("inviteStaffMember error:", error);

    if (invitationRecordId) {
      try {
        await sql`
          UPDATE public.admin_invitations
          SET
            status = 'revoked',
            updated_at = NOW()
          WHERE id = ${invitationRecordId}
            AND status = 'pending'
        `;
      } catch (cleanupError) {
        console.error(
          "Invitation cleanup error:",
          cleanupError
        );
      }
    }

    return {
      success: false,
      error:
        "Unable to send the invitation. Check the email address and try again.",
    };
  }
}

// -----------------------------------------------------
// UPDATE STAFF ROLE
// -----------------------------------------------------

export async function updateStaffRole(
  targetClerkUserId: string,
  newRole: StaffRole
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();

    if (admin.role !== "owner") {
      return {
        success: false,
        error: "Only the store owner can change staff roles.",
      };
    }

    const targetId = clean(targetClerkUserId, 255);

    if (!targetId || !isStaffRole(newRole)) {
      return {
        success: false,
        error: "Invalid staff account or role.",
      };
    }

    if (targetId === admin.clerkUserId) {
      return {
        success: false,
        error: "You cannot change your own owner role.",
      };
    }

    const updated = await sql`
      UPDATE public.admin_users
      SET
        role = ${newRole},
        updated_at = NOW()
      WHERE clerk_user_id = ${targetId}
        AND role <> 'owner'
      RETURNING clerk_user_id
    `;

    if (updated.length === 0) {
      return {
        success: false,
        error: "Staff account not found or cannot be modified.",
      };
    }

    refreshTeamPaths();

    return {
      success: true,
      message: "Staff role updated successfully.",
    };
  } catch (error) {
    console.error("updateStaffRole error:", error);

    return {
      success: false,
      error: "Unable to update the staff role.",
    };
  }
}

// -----------------------------------------------------
// ACTIVATE / DEACTIVATE STAFF
// -----------------------------------------------------

export async function setStaffAccountStatus(
  targetClerkUserId: string,
  isActive: boolean
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();

    if (admin.role !== "owner") {
      return {
        success: false,
        error: "Only the store owner can manage staff access.",
      };
    }

    const targetId = clean(targetClerkUserId, 255);

    if (!targetId || typeof isActive !== "boolean") {
      return {
        success: false,
        error: "Invalid staff account or status.",
      };
    }

    if (targetId === admin.clerkUserId) {
      return {
        success: false,
        error: "You cannot deactivate your own owner account.",
      };
    }

    const updated = await sql`
      UPDATE public.admin_users
      SET
        is_active = ${isActive},
        updated_at = NOW()
      WHERE clerk_user_id = ${targetId}
        AND role <> 'owner'
      RETURNING clerk_user_id
    `;

    if (updated.length === 0) {
      return {
        success: false,
        error: "Staff account not found or cannot be modified.",
      };
    }

    refreshTeamPaths();

    return {
      success: true,
      message: isActive
        ? "Staff account activated."
        : "Staff account deactivated.",
    };
  } catch (error) {
    console.error("setStaffAccountStatus error:", error);

    return {
      success: false,
      error: "Unable to update staff account status.",
    };
  }
}

// -----------------------------------------------------
// REVOKE PENDING INVITATION
// -----------------------------------------------------

export async function revokeStaffInvitation(
  invitationRecordId: string
): Promise<ActionResult> {
  try {
    const admin = await requireAdmin();

    if (admin.role !== "owner") {
      return {
        success: false,
        error: "Only the store owner can revoke invitations.",
      };
    }

    const id = clean(invitationRecordId, 100);

    if (!id) {
      return {
        success: false,
        error: "Invalid invitation.",
      };
    }

    const rows = await sql`
      SELECT
        id,
        clerk_invitation_id
      FROM public.admin_invitations
      WHERE id = ${id}
        AND status = 'pending'
      LIMIT 1
    `;

    if (rows.length === 0) {
      return {
        success: false,
        error: "Pending invitation not found.",
      };
    }

    const invitationId = rows[0]
      .clerk_invitation_id as string | null;

    if (invitationId) {
      const clerk = await clerkClient();

      await clerk.invitations.revokeInvitation(invitationId);
    }

    await sql`
      UPDATE public.admin_invitations
      SET
        status = 'revoked',
        updated_at = NOW()
      WHERE id = ${id}
        AND status = 'pending'
    `;

    refreshTeamPaths();

    return {
      success: true,
      message: "Staff invitation revoked.",
    };
  } catch (error) {
    console.error("revokeStaffInvitation error:", error);

    return {
      success: false,
      error: "Unable to revoke this invitation.",
    };
  }
}
