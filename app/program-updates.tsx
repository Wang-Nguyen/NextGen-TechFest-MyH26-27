"use client";

import { adminPath } from "@/lib/admin-path";
import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

const refreshInterval = 5000;

export default function ProgramUpdates() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const publicPage = pathname === "/" || /^\/(ngay-hoi|cuoc-thi|dang-ky-du-thi)(\/|$)/.test(pathname);
    if (!publicPage && pathname !== adminPath) return;

    function refreshVisiblePage() {
      if (document.visibilityState !== "visible") return;
      if (!publicPage) {
        const module = new URLSearchParams(window.location.search).get("m");
        if (module !== "events" && module !== "contests") return;
      }
      router.refresh();
    }

    const timer = window.setInterval(refreshVisiblePage, refreshInterval);
    document.addEventListener("visibilitychange", refreshVisiblePage);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshVisiblePage);
    };
  }, [pathname, router]);

  return null;
}
