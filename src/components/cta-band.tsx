import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CtaBand({
  title,
  body,
  href = "/assessment",
  label = "Begin the assessment",
  embedded = false,
}: {
  title: string;
  body: string;
  href?: string;
  label?: string;
  /** Render without an outer section wrapper (for use directly under related content). */
  embedded?: boolean;
}) {
  const panel = (
    <div className="rounded-2xl bg-primary px-6 py-10 text-primary-foreground sm:px-10">
      <h2 className="font-heading text-2xl font-bold sm:text-3xl">{title}</h2>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
        {body}
      </p>
      <Link
        href={href}
        className={cn(
          buttonVariants({ variant: "secondary" }),
          "mt-6 inline-flex h-auto min-h-12 max-w-full shrink whitespace-normal px-6 py-3 text-center font-semibold sm:h-12 sm:shrink-0 sm:whitespace-nowrap sm:py-0"
        )}
      >
        {label}
      </Link>
    </div>
  );

  if (embedded) {
    return <div className="mt-10">{panel}</div>;
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
      {panel}
    </section>
  );
}
