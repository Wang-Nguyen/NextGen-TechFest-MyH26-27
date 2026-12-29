"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { adminPath } from "@/lib/admin-path";

const revealSelector = [
  "main section:not(.home-stage, .interior-hero, section section, [data-page-intro], [data-page-intro] section, .profile-overview section)",
  "main .home-facts",
  "main .closing-wrap",
  ".festival-footer .footer-grid",
].join(", ");
const revealInset = 32;
const pendingAttribute = "data-scroll-reveal-pending";

export default function ScrollEffects() {
  const pathname = usePathname();
  const inAdmin = pathname === adminPath || pathname.startsWith(`${adminPath}/`);

  useEffect(() => {
    if (inAdmin || pathname === "/") return;
    const content = document.getElementById("noi-dung");
    if (!content) return;
    const participantPage = content.querySelector(".festival-page, .profile-page, .account-auth");
    if (participantPage && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observed = new Set<Element>();
    const completed = new WeakSet<Element>();
    const animations = new Map<Element, Animation>();
    let bannerCopy: HTMLElement | null = null;
    let frame = 0;

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const { target, boundingClientRect, rootBounds } = entry;
        if (!target.isConnected) continue;
        if (!entry.isIntersecting) {
          const edge = rootBounds?.bottom ?? window.innerHeight - revealInset;
          if (boundingClientRect.height > 0 && boundingClientRect.top >= edge) {
            target.setAttribute(pendingAttribute, "");
          }
          continue;
        }

        observer.unobserve(target);
        observed.delete(target);
        completed.add(target);
        const wasPending = target.hasAttribute(pendingAttribute);
        target.removeAttribute(pendingAttribute);
        if (!wasPending || target.matches(":focus-within")) continue;

        const animation = target.animate(
          [{ translate: "0 32px", opacity: 0 }, { translate: "0 0", opacity: 1 }],
          { duration: 720, easing: "cubic-bezier(.25, .65, .3, 1)" },
        );
        animations.set(target, animation);
        const clear = () => animations.delete(target);
        animation.finished.then(clear, clear);
      }
    }, { rootMargin: `0px 0px -${revealInset}px 0px` });

    function updateBannerCopy() {
      frame = 0;
      if (!bannerCopy) return;
      const offset = Math.min(64, Math.max(0, window.scrollY) * .30);
      if (offset > 0) bannerCopy.style.setProperty("--parallax-position", `0 max(calc(-1 * var(--parallax-distance)), -${offset}px)`);
      else bannerCopy.style.removeProperty("--parallax-position");
    }

    function queueBannerUpdate() {
      if (bannerCopy && !frame) frame = window.requestAnimationFrame(updateBannerCopy);
    }

    const syncTargets = () => {
      for (const target of observed) {
        if (target.isConnected) continue;
        observer.unobserve(target);
        observed.delete(target);
        target.removeAttribute(pendingAttribute);
      }
      for (const [target, animation] of animations) {
        if (!target.isConnected) animation.cancel();
      }
      for (const target of document.querySelectorAll(revealSelector)) {
        if (observed.has(target) || completed.has(target)) continue;
        observed.add(target);
        observer.observe(target);
      }

      const nextCopy = content.querySelector<HTMLElement>("[data-parallax-copy]");
      if (bannerCopy !== nextCopy) {
        bannerCopy?.style.removeProperty("--parallax-position");
        bannerCopy = nextCopy;
        queueBannerUpdate();
      }
    };

    const contentChanges = new MutationObserver(syncTargets);
    contentChanges.observe(content, { childList: true, subtree: true });
    syncTargets();
    window.addEventListener("scroll", queueBannerUpdate, { passive: true });

    return () => {
      observer.disconnect();
      contentChanges.disconnect();
      for (const target of observed) target.removeAttribute(pendingAttribute);
      for (const animation of animations.values()) animation.cancel();
      window.cancelAnimationFrame(frame);
      window.removeEventListener("scroll", queueBannerUpdate);
      bannerCopy?.style.removeProperty("--parallax-position");
    };
  }, [inAdmin, pathname]);

  return null;
}
