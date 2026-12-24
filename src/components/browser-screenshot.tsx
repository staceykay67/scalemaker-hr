import Image from "next/image";
import { cn } from "@/lib/utils";

export function BrowserScreenshot({
  src,
  alt,
  caption,
  className,
  priority,
}: {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    <figure className={cn("min-w-0 max-w-full space-y-3", className)}>
      <div className="overflow-hidden rounded-xl border bg-white shadow-md ring-1 ring-black/5">
        <div
          className="flex items-center gap-1.5 border-b bg-muted/60 px-3 py-2"
          aria-hidden
        >
          <span className="size-2.5 rounded-full bg-red-400/90" />
          <span className="size-2.5 rounded-full bg-amber-400/90" />
          <span className="size-2.5 rounded-full bg-emerald-400/90" />
        </div>
        <div className="relative bg-[#f4f6f8]">
          <Image
            src={src}
            alt={alt}
            width={1440}
            height={900}
            className="h-auto w-full"
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 600px"
            priority={priority}
          />
        </div>
      </div>
      {caption ? (
        <figcaption className="text-center text-sm text-muted-foreground">{caption}</figcaption>
      ) : null}
    </figure>
  );
}