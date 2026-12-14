import { cookies, headers } from "next/headers";
import { adminViewer, globalOperator } from "@/lib/admin-operations";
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
