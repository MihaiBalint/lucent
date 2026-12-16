"use client";

import { useEffect } from "react";
import { readVisualViewport, shouldPinDocument } from "@/lib/viewport";

export function ViewportLock() {
  useEffect(() => {
    const root = document.documentElement;
    let pinning = false;
    const apply = () => {
      const next = readVisualViewport(window.visualViewport, window.innerWidth, window.innerHeight);
      root.style.setProperty("--vv-height", `${next.height}px`);
      root.style.setProperty("--vv-offset", `${next.offsetTop}px`);
      root.style.setProperty("--vv-width", `${next.width}px`);
      if (!pinning && shouldPinDocument(window.scrollX, next.offsetLeft)) {
        pinning = true;
        window.scrollTo(0, 0);
        pinning = false;
      }
    };
    apply();
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", apply);
    viewport?.addEventListener("scroll", apply);
    window.addEventListener("resize", apply);
    window.addEventListener("scroll", apply);
    window.addEventListener("orientationchange", apply);
    return () => {
      viewport?.removeEventListener("resize", apply);
      viewport?.removeEventListener("scroll", apply);
      window.removeEventListener("resize", apply);
      window.removeEventListener("scroll", apply);
      window.removeEventListener("orientationchange", apply);
    };
  }, []);
  return null;
}
