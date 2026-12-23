"use client";

import { useEffect } from "react";
import { capturePromoCodeFromLocation } from "@/lib/promo-code-browser";

/** Persists ?code= from any landing URL through the assessment and checkout flow. */
export function PromoCodeCapture() {
  useEffect(() => {
    capturePromoCodeFromLocation(window.location.search);
  }, []);
  return null;
}