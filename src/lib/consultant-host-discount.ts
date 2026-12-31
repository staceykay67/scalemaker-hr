/** Client-safe hosted discount types and parsing (no Node crypto). */

export type HostDiscountChoice =
  | { mode: "full" }
  | { mode: "percent"; percentOff: number }
  | { mode: "complimentary" };

export function parseHostDiscountChoice(raw: unknown): HostDiscountChoice | { ok: false; error: string } {
  if (raw === null || raw === undefined || raw === "") {
    return { mode: "full" };
  }
  if (typeof raw === "object" && raw !== null) {
    const source = raw as Record<string, unknown>;
    const mode = source.mode;
    if (mode === "full") return { mode: "full" };
    if (mode === "complimentary") return { mode: "complimentary" };
    if (mode === "percent") {
      const percent = readPercent(source.percentOff ?? source.percent);
      if (percent === null) {
        return { ok: false, error: "Enter a discount between 1% and 99%." };
      }
      return { mode: "percent", percentOff: percent };
    }
  }
  if (typeof raw === "string") {
    if (raw === "full") return { mode: "full" };
    if (raw === "complimentary") return { mode: "complimentary" };
    const percent = readPercent(raw);
    if (percent !== null) return { mode: "percent", percentOff: percent };
  }
  return { ok: false, error: "Choose a valid checkout discount." };
}

function readPercent(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 1 || n > 99) return null;
  return n;
}

export function hostDiscountLabel(choice: HostDiscountChoice): string {
  if (choice.mode === "full") return "Full price";
  if (choice.mode === "complimentary") return "Complimentary";
  return `${choice.percentOff}% off`;
}