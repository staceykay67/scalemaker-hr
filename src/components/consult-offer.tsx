import type { MouseEvent } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CONSULT_BUTTON_LABEL,
  CONSULT_CREDIT_NOTE,
  CONSULT_PRICE_LABEL,
  consultOfferCopy,
} from "@/lib/consult-copy";
import { cn } from "@/lib/utils";

export function ConsultOfferLink({
  href,
  className,
  onClick,
}: {
  href: string;
  className?: string;
  onClick?: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  return (
    <Link
      href={href}
      onClick={onClick}
      className={cn(
        buttonVariants(),
        "inline-flex h-auto min-h-11 whitespace-normal px-5 py-2.5 text-center font-semibold",
        className
      )}
    >
      {CONSULT_BUTTON_LABEL}
    </Link>
  );
}

export function ConsultOffer({
  gapNames,
  href,
  onContinue,
}: {
  gapNames: string[];
  href: string;
  onContinue?: () => void;
}) {
  const copy = consultOfferCopy(gapNames);
  return (
    <Card className="mt-10">
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <CardTitle className="text-xl font-semibold text-forest">{copy.heading}</CardTitle>
          <p className="font-heading text-3xl font-bold text-forest">{CONSULT_PRICE_LABEL}</p>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-sm leading-relaxed text-muted-foreground">
        <p>{copy.body}</p>
        <p>{CONSULT_CREDIT_NOTE}</p>
        <ConsultOfferLink href={href} className="mt-2" onClick={onContinue} />
      </CardContent>
    </Card>
  );
}
