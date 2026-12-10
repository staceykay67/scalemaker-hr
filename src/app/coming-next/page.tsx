import type { Metadata } from "next";
import { comingNextItems, comingNextPage } from "@/lib/pages-copy";

export const metadata: Metadata = {
  title: "Coming next",
  description: comingNextPage.intro,
};

export default function ComingNextPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <p className="text-sm font-medium text-sage">{comingNextPage.eyebrow}</p>
      <h1 className="mt-2 max-w-3xl font-heading text-3xl font-bold text-forest sm:text-4xl">
        {comingNextPage.heading}
      </h1>
      <p className="mt-6 max-w-3xl text-base leading-relaxed text-muted-foreground">
        {comingNextPage.intro}
      </p>

      {comingNextItems.length === 0 ? (
        <p className="mt-8 max-w-3xl text-base leading-relaxed text-muted-foreground">
          {comingNextPage.emptyNote}
        </p>
      ) : (
        <ul className="mt-8 max-w-3xl space-y-6">
          {comingNextItems.map((item) => (
            <li key={item.title}>
              <h2 className="font-heading text-lg font-semibold text-forest">{item.title}</h2>
              <p className="mt-2 text-base leading-relaxed text-muted-foreground">{item.detail}</p>
              {item.timing ? (
                <p className="mt-2 text-sm text-muted-foreground">{item.timing}</p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}