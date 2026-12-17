import { EVIDENCE_LABELS_FOOTNOTE, EVIDENCE_SELF_REPORTED_LABEL } from "@/lib/evidence-labels";
import { cn } from "@/lib/utils";

export function EvidenceTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block shrink-0 rounded px-1.5 py-0.5 font-sans text-[11px] font-medium text-forest bg-[#E0E4DB]",
        className
      )}
    >
      {EVIDENCE_SELF_REPORTED_LABEL}
    </span>
  );
}

export function EvidenceLabelsFootnote({ className }: { className?: string }) {
  return (
    <p className={cn("text-xs leading-relaxed text-muted-foreground", className)}>
      {EVIDENCE_LABELS_FOOTNOTE}
    </p>
  );
}