"use client";

import { useEffect, useState } from "react";
import { formatShortcut, isApplePlatform, modLabel } from "@/lib/mod-label";

export function useModLabel() {
  const [label, setLabel] = useState<"⌘" | "Ctrl">("Ctrl");
  useEffect(() => {
    setLabel(modLabel(isApplePlatform()));
  }, []);
  return label;
}

export { formatShortcut };
