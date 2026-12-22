import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/mail";

export const dynamic="force-dynamic";
export default function robots():MetadataRoute.Robots {
  return {rules:{userAgent:"*",allow:"/",disallow:["/quyen-quan-tri-admin","/api/","/auth/","/tai-khoan","/dat-lai-mat-khau","/xac-nhan-email"]},
    sitemap:new URL("/sitemap.xml",appUrl()).href};
}
