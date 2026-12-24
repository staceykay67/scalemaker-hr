import {
  HOW_WE_WORK_CYCLE_BACK,
  HOW_WE_WORK_INTRO,
  HOW_WE_WORK_PHASES,
} from "@/lib/marketing-copy";
import {
  DESKTOP_CYCLE_ARCS,
  DESKTOP_CYCLE_VIEWBOX,
  MOBILE_CYCLE_PATH,
  ringArrowHead,
} from "@/components/how-we-work-cycle-arcs";
import { cn } from "@/lib/utils";

const CENTER_LABEL = "Continuous improvement";

const LG_GRID_SLOTS = [
  "lg:col-start-2 lg:row-start-1 lg:justify-self-center",
  "lg:col-start-3 lg:row-start-2 lg:justify-self-end",
  "lg:col-start-2 lg:row-start-3 lg:justify-self-center",
  "lg:col-start-1 lg:row-start-2 lg:justify-self-start",
] as const;

function PhaseCard({ title, body }: { title: string; body: string }) {
  return (
    <article className="w-full rounded-xl border bg-white p-4 shadow-sm sm:p-5 lg:max-w-[12rem] xl:max-w-[12.5rem]">
      <h3 className="font-heading text-base font-semibold leading-snug text-forest sm:text-lg">
        {title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
    </article>
  );
}

export function HowWeWorkCycle() {
  return (
    <section
      className="border-y bg-secondary/40"
      aria-labelledby="how-we-work-heading"
    >
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2
          id="how-we-work-heading"
          className="font-heading text-2xl font-bold text-forest sm:text-3xl"
        >
          How we work
        </h2>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {HOW_WE_WORK_INTRO}
        </p>

        <div className="mt-10 w-full lg:mx-auto lg:max-w-4xl">
          <div
            className={cn(
              "relative lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(12rem,15rem)_minmax(0,1fr)]",
              "lg:grid-rows-[auto_minmax(12rem,1fr)_auto]",
              "lg:items-center lg:gap-x-4 lg:gap-y-6 xl:gap-x-8"
            )}
          >
            <svg
              viewBox={DESKTOP_CYCLE_VIEWBOX}
              overflow="visible"
              className="pointer-events-none col-start-2 row-start-2 z-0 hidden aspect-square w-full max-w-[16rem] justify-self-center lg:block xl:max-w-[17.5rem]"
              aria-hidden
              role="presentation"
            >
              {DESKTOP_CYCLE_ARCS.map((arc) => (
                <path
                  key={arc.d}
                  d={arc.d}
                  fill="none"
                  stroke={arc.stroke}
                  strokeWidth={12}
                  strokeLinecap="round"
                />
              ))}
              {DESKTOP_CYCLE_ARCS.map((arc) => (
                <path
                  key={`head-${arc.headDeg}`}
                  d={ringArrowHead(200, 200, 132, arc.headDeg)}
                  fill={arc.stroke}
                />
              ))}
            </svg>

            <p
              className="pointer-events-none col-start-2 row-start-2 z-10 hidden max-w-[9rem] justify-self-center text-center font-heading text-sm font-semibold leading-snug text-forest lg:block xl:text-base"
              aria-hidden
            >
              {CENTER_LABEL}
            </p>

            <div className="relative lg:contents">
              <div
                className="pointer-events-none absolute bottom-16 left-1 top-2 z-0 w-8 lg:hidden"
                aria-hidden
              >
                <svg
                  className="h-full w-full"
                  viewBox="0 0 48 100"
                  preserveAspectRatio="none"
                  role="presentation"
                >
                  <path
                    d={MOBILE_CYCLE_PATH}
                    fill="none"
                    stroke="#85956f"
                    strokeWidth={4}
                    strokeLinecap="round"
                  />
                  <path d="M 20 50 L 28 58 L 20 66 Z" fill="#85956f" />
                  <path d="M 16 6 L 24 14 L 16 22 Z" fill="#85956f" />
                </svg>
              </div>

              <ol
                className="relative z-10 m-0 ml-11 flex list-none flex-col gap-5 p-0 lg:ml-0 lg:contents"
                aria-label="How we work process cycle"
              >
                {HOW_WE_WORK_PHASES.map((phase, index) => (
                  <li
                    key={phase.title}
                    className={cn("w-full", LG_GRID_SLOTS[index])}
                  >
                    <PhaseCard title={phase.title} body={phase.body} />
                  </li>
                ))}
              </ol>

              <p className="relative z-10 mt-6 text-center text-sm font-medium text-sage lg:col-span-3 lg:row-start-4 lg:mt-0 lg:sr-only">
                {HOW_WE_WORK_CYCLE_BACK}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}