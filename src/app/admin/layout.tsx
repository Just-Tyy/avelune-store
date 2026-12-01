import type { ReactNode } from "react";

import { requireAdmin } from "@/lib/admin/authorization";
import AdminShell from "@/components/admin/AdminShell";

import "./admin.css";

export const instant = false;

export const metadata = {
  title: "Administration | AVELUNE",
  description: "AVELUNE store administration.",
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const admin = await requireAdmin();

  return (
    <AdminShell role={admin.role}>
      {children}
    </AdminShell>
  );
}