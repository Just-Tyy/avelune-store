
import "server-only";

import { auth } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";

import { sql } from "@/lib/db";

export type AdminRole =
  | "owner"
  | "admin"
  | "editor"
  | "inventory_manager";

export type AdminUser = {
  clerkUserId: string;
  role: AdminRole;
  isActive: boolean;
};

export type AdminPermission =
  | "dashboard:read"
  | "analytics:read"
  | "products:read"
  | "products:create"
  | "products:update"
  | "products:delete"
  | "collections:manage"
  | "orders:read"
  | "orders:manage"
  | "customers:read"
  | "customers:manage"
  | "inventory:read"
  | "inventory:manage"
  | "discounts:manage"
  | "content:manage"
  | "store_settings:manage"
  | "team:manage"
  | "security:manage"
  | "ownership:manage";

const ADMIN_ROLES: AdminRole[] = [
  "owner",
  "admin",
  "editor",
  "inventory_manager",
];

const OWNER_ADMIN_PERMISSIONS: AdminPermission[] = [
  "dashboard:read",
  "analytics:read",

  "products:read",
  "products:create",
  "products:update",
  "products:delete",

  "collections:manage",

  "orders:read",
  "orders:manage",

  "customers:read",
  "customers:manage",

  "inventory:read",
  "inventory:manage",

  "discounts:manage",
  "content:manage",
  "store_settings:manage",
];

const EDITOR_PERMISSIONS: AdminPermission[] = [
  "dashboard:read",
  "products:read",
  "products:create",
  "products:update",
  "collections:manage",
  "content:manage",
];

const INVENTORY_MANAGER_PERMISSIONS: AdminPermission[] = [
  "dashboard:read",
  "products:read",
  "inventory:read",
  "inventory:manage",
];

function isAdminRole(role: string): role is AdminRole {
  return ADMIN_ROLES.includes(role as AdminRole);
}

/**
 * Authenticate the current user and verify their active
 * administrator record in Neon.
 */
export async function requireAdmin(): Promise<AdminUser> {
  const { userId, redirectToSignIn } = await auth();

  if (!userId) {
    return redirectToSignIn({
      returnBackUrl: "/admin",
    });
  }

  const rows = await sql`
    SELECT
      clerk_user_id,
      role,
      is_active
    FROM public.admin_users
    WHERE clerk_user_id = ${userId}
    LIMIT 1
  `;

  const record = rows[0] as
    | {
        clerk_user_id: string;
        role: string;
        is_active: boolean;
      }
    | undefined;

  if (
    !record ||
    !record.is_active ||
    !isAdminRole(record.role)
  ) {
    notFound();
  }

  return {
    clerkUserId: record.clerk_user_id,
    role: record.role,
    isActive: record.is_active,
  };
}

/**
 * Check whether a role has a particular permission.
 * This function does not authenticate the user.
 */
export function hasPermission(
  role: AdminRole,
  permission: AdminPermission
): boolean {
  // Owner has every permission.
  if (role === "owner") {
    return true;
  }

  // Admin has all operational permissions, but cannot
  // manage the team, security controls or ownership.
  if (role === "admin") {
    return OWNER_ADMIN_PERMISSIONS.includes(permission);
  }

  if (role === "editor") {
    return EDITOR_PERMISSIONS.includes(permission);
  }

  if (role === "inventory_manager") {
    return INVENTORY_MANAGER_PERMISSIONS.includes(permission);
  }

  return false;
}

/**
 * Authenticate the user and enforce a specific permission.
 * Unauthorized users are denied server-side.
 */
export async function requirePermission(
  permission: AdminPermission
): Promise<AdminUser> {
  const admin = await requireAdmin();

  if (!hasPermission(admin.role, permission)) {
    notFound();
  }

  return admin;
}

/**
 * Authenticate the user and require the owner role.
 * Use for team management, ownership and sensitive security actions.
 */
export async function requireOwner(): Promise<AdminUser> {
  const admin = await requireAdmin();

  if (admin.role !== "owner") {
    notFound();
  }

  return admin;
}
