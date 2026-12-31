import "server-only";
import { cookies } from "next/headers";
import {
  CONSULTANT_HOST_COOKIE,
  verifyConsultantHostCookieValue,
} from "@/lib/consultant-host-session";

export async function readConsultantHostModeEnabled(): Promise<boolean> {
  const store = await cookies();
  const value = store.get(CONSULTANT_HOST_COOKIE)?.value ?? "";
  return verifyConsultantHostCookieValue(value);
}