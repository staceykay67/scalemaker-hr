import { randomBytes } from "node:crypto";

export function newIntakeResumeToken(): string {
  return randomBytes(24).toString("hex");
}