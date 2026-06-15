"use client";

import { useState, useEffect } from "react";

const DEFAULT_WIDTH = 1024;

export function useBreakpoint() {
  const [width, setWidth] = useState<number>(DEFAULT_WIDTH);

  useEffect(() => {
    setWidth(window.innerWidth);
    const handleResize = () => setWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return {
    isMobile: width < 640,
    isDesktop: width >= 640,
    width,
  };
}
