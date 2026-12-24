import {
  Boxes,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  Search,
  TrendingUp,
} from "lucide-react";

const PHASE_LUCIDE = [Search, ClipboardList, Boxes] as const;

export function ScalemakerMountainMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 32"
      className={className ?? "h-10 w-14 text-sage"}
      aria-hidden
      role="presentation"
    >
      <path
        d="M2 26 L12 12 L18 18 L26 6 L34 16 L42 10 L42 26 Z"
        fill="currentColor"
      />
    </svg>
  );
}

function EvolveIcon({ className }: { className?: string }) {
  return (
    <span className={`relative inline-flex shrink-0 ${className ?? ""}`}>
      <ChartNoAxesColumnIncreasing
        className="size-full text-forest"
        strokeWidth={2.25}
        aria-hidden
      />
      <TrendingUp
        className="absolute -right-1 -top-1 size-[45%] text-forest"
        strokeWidth={2.5}
        aria-hidden
      />
    </span>
  );
}

export function PhaseIcon({
  index,
  className,
}: {
  index: number;
  className?: string;
}) {
  if (index === 3) {
    return <EvolveIcon className={className ?? "size-10 sm:size-11 xl:size-12"} />;
  }
  const Icon = PHASE_LUCIDE[index] ?? Search;
  return (
    <Icon
      className={className ?? "size-10 shrink-0 text-forest"}
      strokeWidth={2.25}
      aria-hidden
    />
  );
}