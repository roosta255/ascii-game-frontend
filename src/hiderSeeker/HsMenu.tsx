import { useHsMatch } from "./HsMatchContext";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { computeAsterisks } from "../navNews";

export const navNewsKey = (matchId: string, account: string) => `hs-nav-news:${matchId}:${account}`;

// Milestone 62c: what each entry shows now, by entry name. A goal that is
// ready and a modifier that is enabled are items of their own, so each is news
// once more when that happens for the first time.
function newsItems(view: any): Record<string, string[]> {
  const openGoals = (view.goals ?? []).filter((goal: any) => goal.status === "OPEN");
  const modifiers = view.modifiers ?? [];
  return {
    Goals: [
      ...openGoals.map((goal: any) => `${goal.goal_id}`),
      ...openGoals.filter((goal: any) => goal.ready).map((goal: any) => `${goal.goal_id}:ready`),
    ],
    Rack: (view.servers ?? []).map((server: any) => `${server.server_id}`),
    Modifiers: [
      ...modifiers.map((modifier: any) => `${modifier.id}`),
      ...modifiers.filter((modifier: any) => modifier.enabled).map((modifier: any) => `${modifier.id}:enabled`),
    ],
  };
}

// Back to the /hs match list, the hider-seeker main menu (milestone 27).
export function MainMenuButton() {
  const navigate = useNavigate();
  return <button onClick={() => navigate("/hs")}>Main menu</button>;
}

// Milestone 62c: Goals, Rack and Modifiers have an asterisk while they show
// something the viewer has not seen.
export function HsMenu() {
  const { matchId, account, mode, view, publicView } = useHsMatch();
  const { pathname } = useLocation();
  
  if (!matchId) {
    return null;
  }
  
  // Define the navigation links in the required order
  const hiderLinks = [
    { name: "Hub", href: `/hs/${matchId}` },
    { name: "Player", href: `/hs/${matchId}/player` },
    { name: "Team", href: `/hs/${matchId}/team` },
    { name: "Goals", href: `/hs/${matchId}/goals` },
    { name: "Rack", href: `/hs/${matchId}/rack` },
    { name: "Intranet", href: `/hs/${matchId}/intranet` },
    { name: "Modifiers", href: `/hs/${matchId}/modifiers` },
    { name: "Json", href: `/hs/${matchId}/json` },
    { name: "Main Menu", href: `/hs` }
  ];
  
  const spectatorLinks = [
    { name: "Hub", href: `/hs/${matchId}` },
    { name: "Player", href: `/hs/${matchId}/player` },
    { name: "Team", href: `/hs/${matchId}/team` },
    { name: "Intranet", href: `/hs/${matchId}/intranet` },
    { name: "Modifiers", href: `/hs/${matchId}/modifiers` },
    { name: "Json", href: `/hs/${matchId}/json` },
    { name: "Main Menu", href: `/hs` }
  ];
  
  const links = mode === "PLAY" ? hiderLinks : spectatorLinks;
  const shown = mode === "PLAY" ? view : publicView;
  const openEntry = links.find((link) => link.href === pathname)?.name ?? null;
  // A server that is removed is forgotten: one built later in its slot is new.
  const news = shown && account
    ? computeAsterisks(navNewsKey(matchId, account), newsItems(shown), openEntry, { forgetGone: ["Rack"] })
    : new Set<string>();
  
  return (
    <>
      <p>Navigation:</p>
      <ul>
        {links.map((link, index) => (
          <li key={index}>
            <Link to={link.href}>{link.name}</Link>
            {news.has(link.name) && <span title="New"> *</span>}
          </li>
        ))}
      </ul>
    </>
  );
}
