
import { redirect } from "next/navigation";

import { requireAdmin } from "@/lib/admin/authorization";
import { sql } from "@/lib/db";
import ProductEditor from "@/components/admin/ProductEditor";

export const instant = false;

export default async function NewProductPage() {
  const admin = await requireAdmin();

  if (admin.role !== "owner" && admin.role !== "admin") {
    redirect("/admin/products");
  }

  const collectionRows = await sql`
    SELECT slug, name
    FROM public.collections
    ORDER BY name ASC
  `;

  const collections = collectionRows.map((row) => ({
    slug: String(row.slug),
    name: String(row.name),
  }));

  return <ProductEditor collections={collections} />;
}
