import {
  HOW_WE_WORK_CYCLE_BACK,
  HOW_WE_WORK_INTRO,
  HOW_WE_WORK_PHASES,
} from "@/lib/marketing-copy";
import {
  DESKTOP_CYCLE_ARCS,
  DESKTOP_CYCLE_RADIUS,
  DESKTOP_CYCLE_VIEWBOX,
  DESKTOP_PHASE_ANCHORS,
  MOBILE_RETURN_RAIL_PATH,
  ringArrowHead,
} from "@/components/how-we-work-cycle-arcs";

const CENTER_LABEL = "Continuous improvement";

const CARD_SHADOW =
  "border border-border/90 shadow-[0_8px_24px_rgba(11,66,44,0.1)]";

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
    <article
      className={`rounded-xl bg-white p-5 ${CARD_SHADOW} ${className ?? ""}`}
    >
      <h3 className="font-heading text-lg font-semibold leading-snug text-forest">
        {title}
      </h3>
      <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
        {body}
      </p>
    </article>
  );
}

function MobileStepArrow() {
  return (
    <div className="flex justify-center py-1.5 pl-11">
      <svg
        width={56}
        height={48}
        viewBox="0 0 56 48"
        aria-hidden
        role="presentation"
      >
        <path
          d="M 28 2 C 40 12, 40 32, 28 42"
          fill="none"
          stroke="#4d6b58"
          strokeWidth={4}
          strokeLinecap="round"
        />
        <path d="M 20 35 L 28 44 L 20 44 Z" fill="#0b422c" />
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
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {HOW_WE_WORK_INTRO}
        </p>

        <div className="mt-20 hidden overflow-visible px-4 sm:mt-28 sm:px-8 lg:block xl:px-2">
          <div className="relative mx-auto aspect-square w-full max-w-[28rem] xl:max-w-[32rem]">
            <svg
              viewBox={DESKTOP_CYCLE_VIEWBOX}
              overflow="visible"
              className="pointer-events-none absolute inset-0 z-0 size-full"
              aria-hidden
              role="presentation"
            >
              <circle
                cx={200}
                cy={200}
                r={DESKTOP_CYCLE_RADIUS}
                fill="none"
                stroke="#c5d0c0"
                strokeWidth={1}
              />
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
                  d={ringArrowHead(200, 200, DESKTOP_CYCLE_RADIUS, arc.headDeg)}
                  fill={arc.stroke}
                />
              ))}
            </svg>

            <p className="pointer-events-none absolute left-1/2 top-1/2 z-10 max-w-[10.5rem] -translate-x-1/2 -translate-y-1/2 text-center font-heading text-xl font-semibold leading-snug text-forest">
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
                    className="absolute w-[15rem] xl:w-[17.5rem]"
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

            <p className="sr-only">{HOW_WE_WORK_CYCLE_BACK}</p>
          </div>
        </div>

        <div className="relative mt-10 min-w-0 lg:hidden">
          <MobileReturnRail />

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
                  <li key={`arrow-${phase.title}`} aria-hidden className="list-none">
                    <MobileStepArrow />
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

function MobileReturnRail() {
  return (
    <div
      className="pointer-events-none absolute bottom-20 left-0 top-4 z-0 w-12 max-lg:block lg:hidden"
      aria-hidden
    >
      <svg
        className="h-full w-full overflow-visible"
        viewBox="0 0 56 100"
        preserveAspectRatio="none"
        role="presentation"
      >
        <path
          d={MOBILE_RETURN_RAIL_PATH}
          fill="none"
          stroke="#4d6b58"
          strokeWidth={5.5}
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </svg>
      <svg
        className="absolute left-1 top-0 h-9 w-9 overflow-visible"
        viewBox="0 0 36 36"
        role="presentation"
      >
        <path d="M 18 30 L 8 8 L 28 12 Z" fill="#0b422c" />
      </svg>
    </div>
  );
}