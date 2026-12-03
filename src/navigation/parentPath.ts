// The screen one level up from `pathname` (router path, without the
// /ascii-game-frontend basename), so the browser Back button walks toward
// the main menu instead of replaying history. null means "already at the
// top": the main menu or the login page.
export function parentPath(pathname: string): string | null {
  const parts = pathname.split("/").filter(Boolean);
  if (parts.length === 0) return null;            // main menu
  if (parts[0] === "login") return null;
  if (parts[0] === "match") return "/";
  if (parts[0] !== "hs") return "/";

  // Hider-Seeker: /hs -> main menu, /hs/:matchId -> hs lobby.
  if (parts.length === 1) return "/";
  const hub = `/hs/${parts[1]}`;
  if (parts.length === 2) return "/hs";

  const [section, id, sub] = parts.slice(2);
  if (section === "servers" && id !== undefined) {
    return sub !== undefined ? `${hub}/servers/${id}` : `${hub}/rack`;
  }
  if (section === "goals" && id !== undefined) return `${hub}/goals`;
  return hub;
}
