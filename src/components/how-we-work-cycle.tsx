import { ChevronDown, ChevronRight, CornerUpLeft } from "lucide-react";
import {
  HOW_WE_WORK_CYCLE_BACK,
  HOW_WE_WORK_INTRO,
  HOW_WE_WORK_PHASES,
} from "@/lib/marketing-copy";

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
        <div
          className="mt-10 flex flex-col items-stretch gap-4 lg:flex-row lg:items-center lg:gap-2"
          aria-label="How we work process cycle"
        >
          {HOW_WE_WORK_PHASES.flatMap((phase, index) => {
            const card = (
              <article
                key={phase.title}
                className="flex-1 rounded-xl border bg-white p-5"
              >
                <h3 className="font-heading text-lg font-semibold text-forest">
                  {phase.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {phase.body}
                </p>
              </article>
            );
            if (index === HOW_WE_WORK_PHASES.length - 1) {
              return [card];
            }
            return [
              card,
              <ChevronDown
                key={`down-${phase.title}`}
                className="mx-auto size-5 shrink-0 text-sage lg:hidden"
                aria-hidden
              />,
              <ChevronRight
                key={`right-${phase.title}`}
                className="hidden size-5 shrink-0 text-sage lg:block"
                aria-hidden
              />,
            ];
          })}
        </div>
        <p className="mt-6 flex items-center justify-center gap-2 text-center text-sm font-medium text-sage">
          <CornerUpLeft className="size-4 shrink-0 lg:hidden" aria-hidden />
          <CornerUpLeft
            className="hidden size-4 shrink-0 rotate-180 lg:block"
            aria-hidden
          />
          <span>{HOW_WE_WORK_CYCLE_BACK}</span>
        </p>
      </div>
    </section>
  );
}