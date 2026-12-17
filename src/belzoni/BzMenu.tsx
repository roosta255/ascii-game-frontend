import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useTurnReport } from "./turnOptions";

// Milestone 6f: the navigation bar at the bottom of every Belzoni match page,
// in the style of the hider-seeker Menu: a "Navigation:" line, then one
// bulleted link per line.
// Milestone 10b: it also sends the Player page options every 10 seconds, so
// the report runs on every match page.
export function BzMenu({ matchId }: { matchId: string }) {
  const { account } = useAuth();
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
  return (
    <>
      <p>Navigation:</p>
      <ul aria-label="Navigation">
        {links.map((link) => (
          <li key={link.name}>
            <Link to={link.href}>{link.name}</Link>
          </li>
        ))}
      </ul>
    </>
  );
}
