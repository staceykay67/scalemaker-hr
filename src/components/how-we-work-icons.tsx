const iconClass = "size-7 text-forest sm:size-8 lg:size-9";

export function ScalemakerMountainMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 32"
      className={className ?? "h-8 w-12 text-sage"}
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

export function UnderstandIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      className={iconClass}
      aria-hidden
      role="presentation"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
    >
      <circle cx={17} cy={17} r={9} />
      <path d="M24 24 L34 34" />
    </svg>
  );
}

export function PlanIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      className={iconClass}
      aria-hidden
      role="presentation"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 8 H28 V34 H12 Z" />
      <path d="M16 14 H24 M16 20 H24 M16 26 H20" />
      <path d="M16 26 L18 28 L22 24" strokeWidth={1.75} />
      <path d="M16 20 L18 22 L22 18" strokeWidth={1.75} />
      <path d="M16 14 L18 16 L22 12" strokeWidth={1.75} />
    </svg>
  );
}

export function BuildIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      className={iconClass}
      aria-hidden
      role="presentation"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinejoin="round"
    >
      <path d="M8 26 L20 18 L32 26 L20 34 Z" />
      <path d="M12 22 L20 16 L28 22 L20 28 Z" />
      <path d="M16 18 L20 14 L24 18 L20 22 Z" />
    </svg>
  );
}

export function EvolveIcon() {
  return (
    <svg
      viewBox="0 0 40 40"
      className={iconClass}
      aria-hidden
      role="presentation"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 30 V20 M16 30 V14 M24 30 V10" />
      <path d="M26 12 L32 8 L32 16 Z" fill="currentColor" stroke="none" />
      <path d="M8 30 H28" />
    </svg>
  );
}

const PHASE_ICONS = [
  UnderstandIcon,
  PlanIcon,
  BuildIcon,
  EvolveIcon,
] as const;

export function PhaseIcon({ index }: { index: number }) {
  const Icon = PHASE_ICONS[index] ?? UnderstandIcon;
  return <Icon />;
}