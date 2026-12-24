import {
  HOW_WE_WORK_HUB,
  HOW_WE_WORK_PHASES,
  HOW_WE_WORK_TAGLINE,
} from "@/lib/marketing-copy";
import {
  ARROW_ORBIT_RADIUS,
  ARROW_STROKE_WIDTH,
  arcArrowheadPath,
  clockwiseArcPath,
  CYCLE_ARROW_STROKE,
  CYCLE_FOREST,
  DIAGRAM_CX,
  DIAGRAM_CY,
  DIAGRAM_VIEWBOX,
  HUB_INNER_RADIUS,
  PHASE_ANCHORS,
  PHASE_ARROWS,
} from "@/components/how-we-work-cycle-arcs";
import { PhaseIcon, ScalemakerMountainMark } from "@/components/how-we-work-icons";

export function HowWeWorkCycle() {
  return (
    <section
      className="relative overflow-hidden border-y bg-background"
      aria-labelledby="how-we-work-heading"
    >
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
        <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-10 lg:pt-2 xl:gap-16">
          <div className="max-w-md">
            <h2
              id="how-we-work-heading"
              className="font-heading text-3xl font-bold text-forest sm:text-4xl"
            >
              How we work
            </h2>
            <div className="mt-5 h-1.5 w-14 rounded-full bg-sage" aria-hidden />
            <p className="mt-6 text-base leading-relaxed text-forest sm:text-lg">
              {HOW_WE_WORK_TAGLINE}
            </p>
          </div>

          <h3 className="sr-only">Our continuous improvement cycle</h3>
          <div className="relative mx-auto mt-12 w-full max-w-[19rem] sm:max-w-sm md:max-w-md lg:mt-0 lg:max-w-lg lg:px-0 xl:max-w-xl">
            <div className="relative aspect-square w-full pb-6 pt-4 sm:pb-4">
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
                  stroke="#d5ded8"
                  strokeWidth={1.5}
                />
                {PHASE_ARROWS.map((arrow) => (
                  <path
                    key={`${arrow.from}-${arrow.to}`}
                    d={clockwiseArcPath(
                      DIAGRAM_CX,
                      DIAGRAM_CY,
                      ARROW_ORBIT_RADIUS,
                      arrow.from,
                      arrow.to
                    )}
                    fill="none"
                    stroke={CYCLE_ARROW_STROKE}
                    strokeWidth={ARROW_STROKE_WIDTH}
                    strokeLinecap="round"
                  />
                ))}
                {PHASE_ARROWS.map((arrow) => (
                  <path
                    key={`head-${arrow.to}`}
                    d={arcArrowheadPath(
                      DIAGRAM_CX,
                      DIAGRAM_CY,
                      ARROW_ORBIT_RADIUS,
                      arrow.to
                    )}
                    fill={CYCLE_FOREST}
                  />
                ))}
              </svg>

              <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex w-[8.25rem] -translate-x-1/2 -translate-y-1/2 flex-col items-center text-center sm:w-[9.5rem] lg:w-[10.5rem]">
                <ScalemakerMountainMark className="mb-1.5 h-6 w-10 text-sage sm:mb-2 sm:h-8 sm:w-12" />
                <p className="font-heading text-sm font-bold leading-tight text-forest sm:text-base lg:text-lg">
                  {HOW_WE_WORK_HUB.title}
                </p>
                <p className="mt-0.5 font-heading text-xs italic leading-snug text-sage sm:mt-1 sm:text-sm lg:text-base">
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
                      className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                      style={{ left: anchor.left, top: anchor.top }}
                    >
                      <div className="flex size-[4.25rem] items-center justify-center rounded-full border-2 border-sage/80 bg-white shadow-sm sm:size-20 lg:size-[5.25rem] xl:size-24">
                        <PhaseIcon index={index} />
                      </div>
                      <span className="mt-1.5 hidden font-heading text-xs font-bold text-forest xl:block xl:text-sm 2xl:text-base">
                        {phase.title}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-8 sm:grid-cols-2 lg:mt-12 xl:grid-cols-4 xl:gap-6">
          {HOW_WE_WORK_PHASES.map((phase) => (
            <div key={phase.title}>
              <h4 className="font-heading text-base font-bold text-forest">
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
        className="pointer-events-none absolute inset-x-0 bottom-0 h-12 w-full text-forest/10 sm:h-16"
        viewBox="0 0 1440 64"
        preserveAspectRatio="none"
        aria-hidden
        role="presentation"
      >
        <path
          fill="currentColor"
          d="M0 32 C240 64 480 0 720 32 C960 64 1200 8 1440 28 L1440 64 L0 64 Z"
        />
      </svg>
    </section>
  );
}