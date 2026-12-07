"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { looksLikeCompanyWebsiteDomain } from "@/lib/company-website";
import {
  requestConsultWebsiteCheck,
  WEBSITE_CHECK_DEBOUNCE_MS,
  type WebsiteCheckState,
} from "@/lib/consult-website-check-client";

export function ConsultWebsiteField({
  value,
  onChange,
  error,
  describedById,
  labelId,
  disabled = false,
  skipLiveCheck = false,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string;
  describedById?: string;
  labelId?: string;
  disabled?: boolean;
  skipLiveCheck?: boolean;
}) {
  const [checkState, setCheckState] = useState<WebsiteCheckState>("idle");
  const [warning, setWarning] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);

  const runCheck = (website: string) => {
    if (skipLiveCheck || disabled) {
      setCheckState("idle");
      setWarning("");
      return;
    }
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    abortRef.current?.abort();
    const trimmed = website.trim();
    if (!trimmed || !looksLikeCompanyWebsiteDomain(trimmed)) {
      setCheckState("idle");
      setWarning("");
      return;
    }
    const requestId = ++requestIdRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    setCheckState("checking");
    setWarning("");
    void (async () => {
      try {
        const result = await requestConsultWebsiteCheck(trimmed, controller.signal);
        if (requestId !== requestIdRef.current) return;
        if (!result.reachable) {
          setCheckState("unreachable");
          setWarning(result.warning ?? "We couldn't find that website. Please double-check it.");
          return;
        }
        setCheckState("reachable");
        setWarning("");
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        if (requestId !== requestIdRef.current) return;
        setCheckState("idle");
        setWarning("");
      }
    })();
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (skipLiveCheck || disabled) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      abortRef.current?.abort();
      setCheckState("idle");
      setWarning("");
    }
  }, [disabled, skipLiveCheck]);

  const statusId = describedById ? `${describedById}-status` : "website-check-status";

  return (
    <div className="space-y-1">
      <div className="relative">
        <Input
          value={value}
          disabled={disabled}
          onChange={(event) => {
            if (disabled) return;
            const next = event.target.value;
            onChange(next);
            if (skipLiveCheck) return;
            if (debounceRef.current) clearTimeout(debounceRef.current);
            abortRef.current?.abort();
            const trimmed = next.trim();
            if (!trimmed || !looksLikeCompanyWebsiteDomain(trimmed)) {
              setCheckState("idle");
              setWarning("");
              return;
            }
            setCheckState("idle");
            debounceRef.current = setTimeout(() => runCheck(next), WEBSITE_CHECK_DEBOUNCE_MS);
          }}
          onBlur={() => {
            if (skipLiveCheck || disabled) return;
            if (debounceRef.current) {
              clearTimeout(debounceRef.current);
              debounceRef.current = null;
            }
            runCheck(value);
          }}
          className={disabled ? "h-11 pr-10 disabled:cursor-not-allowed" : "h-11 pr-10"}
          autoComplete="url"
          aria-invalid={error ? true : undefined}
          aria-labelledby={labelId}
          aria-describedby={[error ? describedById : null, checkState !== "idle" ? statusId : null]
            .filter(Boolean)
            .join(" ") || undefined}
        />
        {checkState === "reachable" ? (
          <Check
            className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-forest/70"
            aria-hidden
          />
        ) : null}
      </div>
      {checkState === "checking" ? (
        <p id={statusId} className="text-xs font-normal text-muted-foreground">
          Checking...
        </p>
      ) : null}
      {checkState === "unreachable" && warning ? (
        <p id={statusId} className="text-xs font-normal text-amber-800" role="status">
          {warning}
        </p>
      ) : null}
    </div>
  );
}