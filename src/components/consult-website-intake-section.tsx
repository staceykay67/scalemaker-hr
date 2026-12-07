"use client";

import { useState } from "react";
import { ConsultWebsiteField } from "@/components/consult-website-field";
import { ConsultWebsiteHowWeUseDialog } from "@/components/consult-website-how-we-use-dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { WEBSITE_HELPER_LINE } from "@/lib/consult-website-intake";
import { cn } from "@/lib/utils";

export function ConsultWebsiteIntakeSection({
  value,
  noWebsite,
  onWebsiteChange,
  onNoWebsiteChange,
  error,
  describedById,
  labelId,
}: {
  value: string;
  noWebsite: boolean;
  onWebsiteChange: (value: string) => void;
  onNoWebsiteChange: (checked: boolean) => void;
  error?: string;
  describedById?: string;
  labelId?: string;
}) {
  const [howWeUseOpen, setHowWeUseOpen] = useState(false);
  const helperId = describedById ? `${describedById}-helper` : "website-intake-helper";

  return (
    <div className="space-y-2">
      <div className={cn(noWebsite && "opacity-60")}>
        <ConsultWebsiteField
          value={value}
          onChange={onWebsiteChange}
          error={error}
          describedById={describedById}
          labelId={labelId}
          disabled={noWebsite}
          skipLiveCheck={noWebsite}
        />
      </div>
      <label className="flex cursor-pointer items-start gap-2 text-sm text-muted-foreground">
        <Checkbox
          checked={noWebsite}
          onCheckedChange={(checked) => onNoWebsiteChange(checked === true)}
          aria-label={"We don't have a website"}
          className="mt-0.5"
        />
        <span>We don&apos;t have a website</span>
      </label>
      <p id={helperId} className="text-xs font-normal leading-relaxed text-muted-foreground">
        {WEBSITE_HELPER_LINE}{" "}
        <button
          type="button"
          className="font-semibold text-forest underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          onClick={() => setHowWeUseOpen(true)}
        >
          How we use it
        </button>
      </p>
      <ConsultWebsiteHowWeUseDialog open={howWeUseOpen} onClose={() => setHowWeUseOpen(false)} />
    </div>
  );
}