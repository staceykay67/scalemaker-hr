const FREE_EMAIL_DOMAINS = new Set([
  "aol.com",
  "gmail.com",
  "gmx.com",
  "hotmail.com",
  "icloud.com",
  "live.com",
  "mail.com",
  "me.com",
  "msn.com",
  "outlook.com",
  "proton.me",
  "protonmail.com",
  "yahoo.com",
  "yandex.com",
  "zoho.com",
]);

export function isValidEmailFormat(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/** Work email: valid format and not a common consumer mailbox domain. */
export function isBusinessEmail(value: string): boolean {
  const trimmed = value.trim().toLowerCase();
  if (!isValidEmailFormat(trimmed)) return false;
  const domain = trimmed.split("@")[1];
  return Boolean(domain) && !FREE_EMAIL_DOMAINS.has(domain);
}