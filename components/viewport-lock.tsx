"use client";

import { useEffect } from "react";
import { readVisualViewport } from "@/lib/viewport";

export function ViewportLock() {
  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const next = readVisualViewport(window.visualViewport, window.innerHeight);
      root.style.setProperty("--vv-height", `${next.height}px`);
      root.style.setProperty("--vv-offset", `${next.offset}px`);
    };
    apply();
    const viewport = window.visualViewport;
    viewport?.addEventListener("resize", apply);
    viewport?.addEventListener("scroll", apply);
    window.addEventListener("orientationchange", apply);
    return () => {
      viewport?.removeEventListener("resize", apply);
      viewport?.removeEventListener("scroll", apply);
      window.removeEventListener("orientationchange", apply);
    };
  }, []);
  return null;
}
