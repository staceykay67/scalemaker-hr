export type UnreadableWebsite = {
  url: string;
  reason: string;
};

export const CLIENT_WEBSITE_WARNING =
  "We couldn't find that website. Please double-check it.";

export function staceyUnreadableWebsiteFlagLine(input: UnreadableWebsite): string {
  return `⚠ Website could not be read: ${input.url.trim()} (${input.reason.trim()})`;
}

export function consultPlanDocUnreadableWebsiteNote(input: UnreadableWebsite): string {
  return `Note: the website the client entered (${input.url.trim()}) could not be read: ${input.reason.trim()}. Confirm the correct address.`;
}

export function clientUnreadableWebsiteReachabilityLine(input: UnreadableWebsite): string {
  return `We couldn't reach the website you entered (${input.url.trim()}). If it was mistyped, just reply with the correct address so we can prepare.`;
}