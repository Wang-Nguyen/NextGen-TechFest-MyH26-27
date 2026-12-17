import { cookies, headers } from "next/headers";
import { adminViewer, can } from "@/lib/admin-operations";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminCookieName } from "@/lib/store";

export async function experienceViewer() {
  if (!isAdminNetworkAllowed(await headers())) return;
  const viewer = adminViewer((await cookies()).get(adminCookieName)?.value);
  return viewer && can(viewer, "tests") ? viewer : undefined;
}
