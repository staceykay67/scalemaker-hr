"use client";

import { useEffect, useId, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  CONSULTANT_HOST_HELP_STEPS,
  CONSULTANT_HOST_HELP_TITLE,
  CONSULTANT_HOST_HELP_TROUBLE,
  CONSULTANT_HOST_HELP_TROUBLE_TITLE,
} from "@/lib/consultant-host-help-copy";

export function ConsultantHostHelpModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      closeRef.current?.focus();
    }
    if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };
    dialog.addEventListener("cancel", onCancel);
    return () => dialog.removeEventListener("cancel", onCancel);
  }, [onClose]);

  function trapFocus(event: { key: string; shiftKey: boolean; preventDefault: () => void }) {
    if (event.key !== "Tab" || !dialogRef.current) return;
    const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
      'button, [href], input, textarea, select, [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 m-auto max-h-[90vh] w-[min(100%,42rem)] overflow-y-auto rounded-xl border-2 border-forest/40 bg-white p-0 text-forest shadow-xl backdrop:bg-black/50"
      onKeyDown={trapFocus}
    >
      <div className="border-b border-sage/40 bg-sage/10 px-6 py-4">
        <div className="flex items-start justify-between gap-4">
          <h2 id={titleId} className="font-heading text-2xl font-bold leading-snug">
            {CONSULTANT_HOST_HELP_TITLE}
          </h2>
          <Button
            ref={closeRef}
            type="button"
            variant="outline"
            className="h-11 shrink-0 border-forest/40 px-4 text-base font-semibold"
            onClick={onClose}
          >
            Close
          </Button>
        </div>
        <p className="mt-2 text-lg text-forest/90">
          Plain steps for hosting a client. You can also{" "}
          <Link href="/assessment/host-help" className="font-semibold underline underline-offset-2">
            open a printable page
          </Link>{" "}
          in another tab.
        </p>
      </div>
      <div className="space-y-8 px-6 py-6 text-lg leading-relaxed">
        <ol className="list-decimal space-y-4 pl-6">
          {CONSULTANT_HOST_HELP_STEPS.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
        <section aria-labelledby={`${titleId}-trouble`}>
          <h3 id={`${titleId}-trouble`} className="font-heading text-xl font-semibold">
            {CONSULTANT_HOST_HELP_TROUBLE_TITLE}
          </h3>
          <ul className="mt-3 list-disc space-y-2 pl-6">
            {CONSULTANT_HOST_HELP_TROUBLE.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      </div>
    </dialog>
  );
}