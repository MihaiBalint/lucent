"use client";

import { useEffect, useState } from "react";

export function useModLabel() {
  const [label, setLabel] = useState("Ctrl");
  useEffect(() => {
    if (/Mac|iPhone|iPad|iPod/.test(navigator.userAgent)) setLabel("⌘");
  }, []);
  return label;
}
