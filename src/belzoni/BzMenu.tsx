import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { computeAsterisks } from "../navNews";
import { useTurnReport } from "./turnOptions";

export const navNewsKey = (matchId: string, account: string) => `bz-nav-news:${matchId}:${account}`;

// Milestone 62b: what each entry shows now, by entry name.
function newsItems(view: any): Record<string, string[]> {
  return {
    Rooms: (view.rooms ?? []).filter((room: any) => !room.hidden).map((room: any) => String(room.id)),
    Goals: (view.goals ?? []).map((goal: any) => String(goal.index)),
    Modifiers: [
      ...(view.modifiers ?? []).map((m: any) => `${m.modifier}:${m.host}:${m.host_id}`),
      ...(view.triggered_curses ?? []).map((c: any) => `curse:${c.curse}`),
    ],
  };
}

// Milestone 6f: the navigation bar at the bottom of every Belzoni match page,
// in the style of the hider-seeker Menu: a "Navigation:" line, then one
// bulleted link per line.
// Milestone 10b: it also sends the Player page options every 10 seconds, so
// the report runs on every match page.
// Milestone 62b: Rooms, Goals and Modifiers have an asterisk while they show
// something the player has not seen. `view` is null while the match loads.
export function BzMenu({ matchId, view }: { matchId: string; view: any }) {
  const { account } = useAuth();
  const { pathname } = useLocation();
  useTurnReport(matchId, account);
  const links = [
    { name: "Rooms", href: `/bz/${matchId}` },
    { name: "Expedition", href: `/bz/${matchId}/expedition` },
    { name: "Goals", href: `/bz/${matchId}/goals` },
    { name: "Modifiers", href: `/bz/${matchId}/modifiers` },
    { name: "Player", href: `/bz/${matchId}/player` },
    { name: "Belzoni matches", href: "/bz" },
    { name: "Main Menu", href: "/" },
  ];
  const started = view && view.phase !== "LOBBY" && !view.closed;
  const openEntry = links.find((link) => link.href === pathname)?.name ?? null;
  const news = started && account
    ? computeAsterisks(navNewsKey(matchId, account), newsItems(view), openEntry)
    : new Set<string>();
  return (
    <>
      <p>Navigation:</p>
      <ul aria-label="Navigation">
        {links.map((link) => (
          <li key={link.name}>
            <Link to={link.href}>{link.name}</Link>
            {news.has(link.name) && <span title="New"> *</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
