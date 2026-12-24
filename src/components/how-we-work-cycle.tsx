import {
  HOW_WE_WORK_HUB,
  HOW_WE_WORK_PHASES,
  HOW_WE_WORK_TAGLINE,
} from "@/lib/marketing-copy";
import {
  ARROW_STROKE_WIDTH,
  arcArrowheadPath,
  clockwiseArcPath,
  DIAGRAM_CX,
  DIAGRAM_CY,
  DIAGRAM_VIEWBOX,
  HUB_INNER_RADIUS,
  NODE_ORBIT_RADIUS,
  PHASE_ANCHORS,
  PHASE_ARROWS,
} from "@/components/how-we-work-cycle-arcs";
import { PhaseIcon, ScalemakerMountainMark } from "@/components/how-we-work-icons";

function PhaseNode({
  title,
  index,
}: {
  title: string;
  index: number;
}) {
  return (
    <div className="flex size-[5.5rem] flex-col items-center justify-center gap-1 rounded-full border-2 border-sage bg-card px-1.5 py-2 text-center shadow-sm min-[400px]:size-[7.25rem] sm:size-32 lg:size-[8.25rem] xl:size-36">
      <PhaseIcon
        index={index}
        className="size-9 shrink-0 text-forest min-[400px]:size-10 sm:size-11 xl:size-12"
      />
      <span className="font-heading text-[11px] font-semibold leading-tight text-forest min-[400px]:text-xs lg:text-base">
        {title}
      </span>
    </div>
  );
}

export function HowWeWorkCycle() {
  return (
    <section
      className="relative border-y bg-white"
      aria-labelledby="how-we-work-heading"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="lg:grid lg:grid-cols-2 lg:items-center lg:gap-8 xl:gap-12">
          <div className="max-w-xl">
            <h2
              id="how-we-work-heading"
              className="font-heading text-2xl font-bold text-forest sm:text-3xl"
            >
              How we work
            </h2>
            <div className="mt-4 h-1.5 w-14 rounded-full bg-sage" aria-hidden />
            <p className="mt-5 text-lg font-medium leading-relaxed text-forest xl:text-xl">
              {HOW_WE_WORK_TAGLINE}
            </p>
          </div>

          <h3 className="sr-only">Our continuous improvement cycle</h3>
          <div className="relative mt-10 w-full lg:mt-0">
            <div className="relative mx-auto aspect-square w-full max-w-[min(calc(100vw-2.5rem),20rem)] min-[400px]:max-w-[24rem] lg:max-w-none">
              <svg
                viewBox={DIAGRAM_VIEWBOX}
                className="absolute inset-0 size-full"
                aria-hidden
                role="presentation"
              >
                <circle
                  cx={DIAGRAM_CX}
                  cy={DIAGRAM_CY}
                  r={HUB_INNER_RADIUS}
                  fill="none"
                  className="text-sage/30"
                  stroke="currentColor"
                  strokeWidth={2}
                />
                <g className="text-forest" stroke="currentColor" fill="none">
                  {PHASE_ARROWS.map((arrow) => (
                    <path
                      key={`${arrow.from}-${arrow.to}`}
                      d={clockwiseArcPath(
                        DIAGRAM_CX,
                        DIAGRAM_CY,
                        NODE_ORBIT_RADIUS,
                        arrow.from,
                        arrow.to,
                        arrow.clockwise
                      )}
                      strokeWidth={ARROW_STROKE_WIDTH}
                      strokeLinecap="round"
                    />
                  ))}
                </g>
                <g className="text-forest" fill="currentColor">
                  {PHASE_ARROWS.map((arrow) => (
                    <path
                      key={`head-${arrow.to}`}
                      d={arcArrowheadPath(
                        DIAGRAM_CX,
                        DIAGRAM_CY,
                        NODE_ORBIT_RADIUS,
                        arrow.to,
                        16,
                        10,
                        arrow.clockwise
                      )}
                    />
                  ))}
                </g>
              </svg>

              <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex w-[30%] -translate-x-1/2 -translate-y-1/2 flex-col items-center px-0.5 text-center min-[400px]:w-[32%] sm:w-[36%] lg:w-[38%]">
                <ScalemakerMountainMark className="mb-0.5 h-5 w-8 text-sage min-[400px]:mb-1 min-[400px]:h-6 min-[400px]:w-10 sm:mb-2 sm:h-9 sm:w-14 lg:h-10 lg:w-16" />
                <p className="font-heading text-[11px] font-bold leading-tight text-forest min-[400px]:text-xs sm:text-base lg:text-xl">
                  {HOW_WE_WORK_HUB.title}
                </p>
                <p className="mt-0.5 max-w-[5.5rem] font-heading text-[9px] italic leading-snug text-sage min-[400px]:max-w-[6.5rem] min-[400px]:text-[10px] sm:mt-1 sm:max-w-[9.5rem] sm:text-xs lg:text-sm">
                  {HOW_WE_WORK_HUB.subtitle}
                </p>
              </div>

              <ol
                className="absolute inset-0 z-20 m-0 list-none p-0"
                aria-label="How we work phases"
              >
                {HOW_WE_WORK_PHASES.map((phase, index) => {
                  const anchor = PHASE_ANCHORS[index];
                  return (
                    <li
                      key={phase.title}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      style={{ left: anchor.left, top: anchor.top }}
                    >
                      <PhaseNode title={phase.title} index={index} />
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 sm:gap-6 xl:mt-12 xl:grid-cols-4">
          {HOW_WE_WORK_PHASES.map((phase) => (
            <div key={phase.title}>
              <h4 className="font-heading text-base font-semibold leading-snug text-foreground">
                {phase.title}
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {phase.body}
              </p>
            </div>
          ))}
        </div>
      </div>

      <svg
        className="pointer-events-none absolute inset-x-0 bottom-0 h-10 w-full text-secondary sm:h-12"
        viewBox="0 0 1440 48"
        preserveAspectRatio="none"
        aria-hidden
        role="presentation"
      >
        <path
          fill="currentColor"
          d="M0 24 C240 48 480 0 720 24 C960 48 1200 8 1440 20 L1440 48 L0 48 Z"
          opacity={0.65}
        />
      </svg>
    </section>
  );
}