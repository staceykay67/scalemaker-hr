import {
  HOW_WE_WORK_CYCLE_BACK,
  HOW_WE_WORK_INTRO,
  HOW_WE_WORK_PHASES,
} from "@/lib/marketing-copy";
import {
  clockwiseRingArrowPath,
  CYCLE_RING_STROKE_WIDTH,
  CYCLE_THEME_STROKE,
  DESKTOP_ARROW_DEGREES,
  DESKTOP_CYCLE_INNER_RADIUS,
  DESKTOP_CYCLE_RADIUS,
  DESKTOP_CYCLE_VIEWBOX,
  DESKTOP_PHASE_ANCHORS,
  MOBILE_CHEVRON_DOWN,
} from "@/components/how-we-work-cycle-arcs";

const CENTER_LABEL = "Continuous improvement";
const CX = 280;
const CY = 280;

const CARD_SHADOW =
  "border border-border/90 bg-white shadow-[0_8px_24px_rgba(11,66,44,0.08)]";

function PhaseCard({
  title,
  body,
  className,
}: {
  title: string;
  body: string;
  className?: string;
}) {
  return (
    <article className={`rounded-xl p-5 ${CARD_SHADOW} ${className ?? ""}`}>
      <h3 className="font-heading text-lg font-semibold leading-snug text-forest">
        {title}
      </h3>
      <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
    </article>
  );
}

function MobileStepConnector() {
  return (
    <div className="flex justify-center py-2 pl-11" aria-hidden>
      <svg width={32} height={36} viewBox="0 0 32 36" role="presentation">
        <line
          x1={16}
          y1={2}
          x2={16}
          y2={26}
          stroke={CYCLE_THEME_STROKE}
          strokeWidth={3}
          strokeLinecap="round"
        />
        <path d={MOBILE_CHEVRON_DOWN} fill={CYCLE_THEME_STROKE} />
      </svg>
    </div>
  );
}

export function HowWeWorkCycle() {
  return (
    <section
      className="border-y bg-secondary/40"
      aria-labelledby="how-we-work-heading"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 pb-24 sm:px-6 lg:pb-28">
        <h2
          id="how-we-work-heading"
          className="font-heading text-2xl font-bold text-forest sm:text-3xl"
        >
          How we work
        </h2>
        <p className="mb-0 mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {HOW_WE_WORK_INTRO}
        </p>

        <div className="mt-12 hidden lg:block">
          <div className="relative mx-auto w-full max-w-[36rem] px-1 pt-32 pb-6 xl:max-w-[48rem] 2xl:max-w-[52rem]">
            <div className="relative mx-auto aspect-square w-full">
              <svg
                viewBox={DESKTOP_CYCLE_VIEWBOX}
                className="pointer-events-none absolute inset-0 z-0 size-full"
                aria-hidden
                role="presentation"
              >
                <circle
                  cx={CX}
                  cy={CY}
                  r={DESKTOP_CYCLE_INNER_RADIUS}
                  fill="none"
                  stroke="#d5ded8"
                  strokeWidth={1}
                />
                <circle
                  cx={CX}
                  cy={CY}
                  r={DESKTOP_CYCLE_RADIUS}
                  fill="none"
                  stroke={CYCLE_THEME_STROKE}
                  strokeWidth={CYCLE_RING_STROKE_WIDTH}
                  strokeLinecap="round"
                />
              </svg>

              <p className="pointer-events-none absolute left-1/2 top-1/2 z-10 max-w-[10rem] -translate-x-1/2 -translate-y-1/2 text-center font-heading text-lg font-semibold leading-snug text-forest xl:max-w-[11rem] xl:text-xl">
                {CENTER_LABEL}
              </p>

              <ol
                className="absolute inset-0 z-20 m-0 list-none p-0"
                aria-label="How we work process cycle"
              >
                {HOW_WE_WORK_PHASES.map((phase, index) => {
                  const anchor = DESKTOP_PHASE_ANCHORS[index];
                  return (
                    <li
                      key={phase.title}
                      className="absolute w-[11.5rem] xl:w-[15rem] 2xl:w-[16rem]"
                      style={{
                        left: anchor.left,
                        top: anchor.top,
                        transform: "translate(-50%, -50%)",
                      }}
                    >
                      <PhaseCard title={phase.title} body={phase.body} />
                    </li>
                  );
                })}
              </ol>

              <svg
                viewBox={DESKTOP_CYCLE_VIEWBOX}
                className="pointer-events-none absolute inset-0 z-[30] size-full"
                aria-hidden
                role="presentation"
              >
                {DESKTOP_ARROW_DEGREES.map((deg) => (
                  <path
                    key={deg}
                    d={clockwiseRingArrowPath(CX, CY, DESKTOP_CYCLE_RADIUS, deg)}
                    fill={CYCLE_THEME_STROKE}
                  />
                ))}
              </svg>
            </div>

            <p className="sr-only">{HOW_WE_WORK_CYCLE_BACK}</p>
          </div>
        </div>

        <div className="relative mt-10 min-w-0 lg:hidden">
          <MobileReturnBracket />

          <ol
            className="relative z-10 m-0 flex list-none flex-col p-0 pl-11"
            aria-label="How we work process cycle"
          >
            {HOW_WE_WORK_PHASES.flatMap((phase, index) => {
              const items = [
                <li key={phase.title} className="min-w-0 w-full">
                  <PhaseCard title={phase.title} body={phase.body} />
                </li>,
              ];
              if (index < HOW_WE_WORK_PHASES.length - 1) {
                items.push(
                  <li key={`step-${phase.title}`} className="list-none">
                    <MobileStepConnector />
                  </li>
                );
              }
              return items;
            })}
          </ol>

          <p className="relative z-10 mt-6 text-center text-sm font-medium text-sage">
            {HOW_WE_WORK_CYCLE_BACK}
          </p>
        </div>
      </div>
    </section>
  );
}

function MobileReturnBracket() {
  return (
    <div
      className="pointer-events-none absolute bottom-14 left-0 top-3 z-0 w-10 max-lg:block lg:hidden"
      aria-hidden
    >
      <div className="relative h-full w-full">
        <svg
          className="block h-full w-full overflow-visible"
          viewBox="0 0 40 1000"
          preserveAspectRatio="xMinYMid meet"
          role="presentation"
        >
          <defs>
            <marker
              id="mobile-return-arrowhead"
              viewBox="0 0 14 14"
              markerWidth="14"
              markerHeight="14"
              refX="13"
              refY="7"
              orient="auto"
              markerUnits="userSpaceOnUse"
            >
              <path d="M 0 3 L 13 7 L 0 11 Z" fill={CYCLE_THEME_STROKE} />
            </marker>
          </defs>
          <path
            d="M 30 988 A 14 14 0 0 1 14 974 L 14 22 A 14 14 0 0 1 30 8"
            fill="none"
            stroke={CYCLE_THEME_STROKE}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            markerEnd="url(#mobile-return-arrowhead)"
          />
        </svg>
      </div>
    </div>
  );
}