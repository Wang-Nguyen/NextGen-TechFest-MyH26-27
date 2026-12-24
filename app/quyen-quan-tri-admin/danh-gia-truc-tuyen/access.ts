import { cookies, headers } from "next/headers";
import { rows, configuredAdmin, adminViewer, globalOperator } from "@/lib/admin-operations";
import { adminCookieName } from "@/lib/store";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminPath } from "@/lib/admin-path";

export const onlineAdminPath = `${adminPath}/danh-gia-truc-tuyen`;
export const validAdminId = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9-]{36}$/i.test(value);

export async function assessmentAdmin() {
  if (!isAdminNetworkAllowed(await headers())) return;
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  return viewer && globalOperator(viewer) ? viewer : undefined;
}

export function reviewers() {
  const people = rows(`SELECT s.id,s.label FROM ops_staff s JOIN ops_super_admins a ON a.staff_id=s.id
    WHERE s.active=1 AND (s.role='administrator' OR (s.role='super' AND a.approved_at IS NOT NULL))
    ORDER BY s.label`).map(r=>({id:String(r.id),label:String(r.label)}));
  const bootstrap = configuredAdmin("super");
  if (bootstrap?.active) people.push({id:bootstrap.id,label:bootstrap.label});
  return people;
}
