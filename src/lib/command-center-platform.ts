export function commandCenterBaseUrl(): string {
  return process.env.COMMAND_CENTER_BASE_URL?.trim().replace(/\/$/, "") ?? "";
}

export function platformApiSecret(): string {
  return process.env.PLATFORM_API_SECRET?.trim() ?? "";
}

export function platformConfigured(): boolean {
  return Boolean(commandCenterBaseUrl() && platformApiSecret());
}