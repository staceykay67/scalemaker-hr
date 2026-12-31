"use client";

import { clearConsultantHostClientState } from "@/lib/consultant-host-client-reset";
import { Button } from "@/components/ui/button";

export function ConsultantHostBanner({ showEndSession = false }: { showEndSession?: boolean }) {
  return (
    <div
      className="border-b border-sage/50 bg-sage/10 px-4 py-2 text-center text-sm text-forest"
      role="status"
    >
      <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-center gap-3">
        <span>You are hosting this session for a client.</span>
        {showEndSession ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 border-forest/30 bg-white px-3 text-xs font-semibold"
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
  );
}