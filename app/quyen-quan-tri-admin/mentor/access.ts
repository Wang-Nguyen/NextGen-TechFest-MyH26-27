import { permitted } from "@/lib/access-policy";
import { cookies,headers } from "next/headers";
import { adminViewer,hasAdminAccess } from "@/lib/admin-operations";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminCookieName } from "@/lib/store";

export async function operator(self=false, readOnly=false){
  if(!isAdminNetworkAllowed(await headers())) return;
  const viewer=adminViewer((await cookies()).get(adminCookieName)?.value);
  if(viewer&&((self && permitted(viewer,"mentor"))||hasAdminAccess(viewer)||(readOnly && viewer.role==="operations"))) return viewer;
}
