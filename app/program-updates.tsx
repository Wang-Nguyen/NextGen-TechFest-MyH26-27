"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

const refreshInterval = 5000;

export default function ProgramUpdates() {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (pathname !== "/" && !/^\/(ngay-hoi|cuoc-thi|dang-ky-du-thi)(\/|$)/.test(pathname)) return;

    function refreshVisiblePage() {
      if (document.visibilityState !== "visible") return;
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
