import { cookies,headers } from "next/headers";
import { adminViewer,hasAdminAccess } from "@/lib/admin-operations";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminCookieName } from "@/lib/store";

export async function operator(self=false){
  if(!isAdminNetworkAllowed(await headers())) return;
  const viewer=adminViewer((await cookies()).get(adminCookieName)?.value);
  if(viewer&&(self||hasAdminAccess(viewer))) return viewer;
}
