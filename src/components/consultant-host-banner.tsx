"use client";

import { useEffect, useState } from "react";
import { clearConsultantHostClientState } from "@/lib/consultant-host-client-reset";
import {
  CONSULTANT_HOST_HELP_STORAGE_KEY,
  CONSULTANT_HOST_STEP_LABELS,
  type ConsultantHostStep,
} from "@/lib/consultant-host-help-copy";
import { ConsultantHostHelpModal } from "@/components/consultant-host-help-modal";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const ORDER: ConsultantHostStep[] = ["assessment", "results", "checkout"];

export function ConsultantHostBanner({
  showEndSession = false,
  step = "assessment",
}: {
  showEndSession?: boolean;
  step?: ConsultantHostStep;
}) {
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(CONSULTANT_HOST_HELP_STORAGE_KEY) === "1") return;
      localStorage.setItem(CONSULTANT_HOST_HELP_STORAGE_KEY, "1");
      setHelpOpen(true);
    } catch {
      // ignore
    }
  }, []);

  const stepIndex = ORDER.indexOf(step);

  return (
    <>
      <div
        className="border-b border-sage/50 bg-sage/15 px-4 py-3 text-center text-base text-forest"
        role="status"
      >
        <div className="mx-auto flex max-w-5xl flex-col items-center gap-3">
          <p className="font-semibold">You are hosting this session for a client.</p>
          <nav
            aria-label="Hosted session progress"
            className="flex flex-wrap items-center justify-center gap-2 text-sm font-medium sm:text-base"
          >
            {ORDER.map((id, index) => (
              <span key={id} className="inline-flex items-center gap-2">
                {index > 0 ? <span aria-hidden="true" className="text-forest/50">&gt;</span> : null}
                <span
                  className={cn(
                    "rounded-full px-3 py-1",
                    index === stepIndex ? "bg-forest text-white" : "bg-white/80 text-forest"
                  )}
                >
                  {CONSULTANT_HOST_STEP_LABELS[id]}
                </span>
              </span>
            ))}
          </nav>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              className="h-11 min-w-[11rem] px-5 text-base font-semibold"
              onClick={() => setHelpOpen(true)}
            >
              How this works
            </Button>
            {showEndSession ? (
              <Button
                type="button"
                variant="outline"
                className="h-11 border-forest/40 bg-white px-5 text-base font-semibold"
                onClick={() => {
                  clearConsultantHostClientState();
                  window.location.href = "/assessment";
                }}
              >
                End session
              </Button>
            ) : null}
          </div>
        </div>
      </div>
      <ConsultantHostHelpModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </>
  );
}