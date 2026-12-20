/** An invite to the Discord server, or null (no button) when unset or not https. */
export function discordUrl(value: string | undefined): string | null {
  const url = value?.trim();
  return url && /^https:\/\/\S+$/.test(url) ? url : null;
}
