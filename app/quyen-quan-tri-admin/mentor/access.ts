import { cookies,headers } from "next/headers";
import { adminViewer,globalOperator } from "@/lib/admin-operations";
import { isAdminNetworkAllowed } from "@/lib/admin-network";
import { adminCookieName } from "@/lib/store";

export async function operator(){
  if(!isAdminNetworkAllowed(await headers())) return;
  const viewer=adminViewer((await cookies()).get(adminCookieName)?.value);
  if(viewer&&globalOperator(viewer)) return viewer;
}
