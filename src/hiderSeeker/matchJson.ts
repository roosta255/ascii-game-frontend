export function matchJson(match: unknown, view: unknown): string {
  return JSON.stringify({ match, view }, null, 2);
}