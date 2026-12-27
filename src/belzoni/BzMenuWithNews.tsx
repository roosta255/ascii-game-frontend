import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { useTurnReport } from "./turnOptions";
import { computeAsterisks } from "../navNews";

// Milestone 6f: the navigation bar at the bottom of every Belzoni match page,
// in the style of the hider-seeker Menu: a "Navigation:" line, then one
// bulleted link per line.
// Milestone 10b: it also sends the Player page options every 10 seconds, so
// the report runs on every match page.
export function BzMenuWithNews({ matchId, view }: { matchId: string; view: any }) {
  const { account } = useAuth();
  useTurnReport(matchId, account);
  
  // Guard logic: if view is null, or in lobby, or closed, skip asterisks
  if (!view || view.phase === "LOBBY" || view.closed === true) {
    // Render the original BzMenu without asterisks
    return (
      <>
        <p>Navigation:</p>
        <ul aria-label="Navigation">
          <li key="Rooms"><Link to={`/bz/${matchId}`}>Rooms</Link></li>
          <li key="Expedition"><Link to={`/bz/${matchId}/expedition`}>Expedition</Link></li>
          <li key="Goals"><Link to={`/bz/${matchId}/goals`}>Goals</Link></li>
          <li key="Modifiers"><Link to={`/bz/${matchId}/modifiers`}>Modifiers</Link></li>
          <li key="Player"><Link to={`/bz/${matchId}/player`}>Player</Link></li>
          <li key="Belzoni matches"><Link to="/bz">Belzoni matches</Link></li>
          <li key="Main Menu"><Link to="/">Main Menu</Link></li>
        </ul>
      </>
    );
  }
  
  // Derive storage key from matchId and account ID
  const accountId = account || localStorage.getItem('currentAccount') || 'unknown';
  const storageKey = `${matchId}:${accountId}`;
  
  // Build itemsByEntry based on view data
  const itemsByEntry: Record<string, string[]> = {
    Rooms: [],
    Goals: [],
    Modifiers: []
  };
  
  // Rooms: array of room.id for each room in view.rooms where room.hidden is false or absent
  if (view.rooms) {
    itemsByEntry.Rooms = view.rooms
      .filter((room: any) => !room.hidden || room.hidden === undefined)
      .map((room: any) => room.id.toString());
  }
  
  // Goals: array of goal.index for each goal in view.goals
  if (view.goals) {
    itemsByEntry.Goals = view.goals.map((goal: any) => goal.index.toString());
  }
  
  // Modifiers: for each active modifier in view.modifiers, push the string 
  // `${modifier.modifier}|${modifier.host}|${modifier.host_id}`
  // For each triggered curse in view.triggered_curses, push the curse name
  if (view.modifiers) {
    itemsByEntry.Modifiers = view.modifiers.map((modifier: any) => 
      `${modifier.modifier}|${modifier.host}|${modifier.host_id}`
    );
  }
  
  if (view.triggered_curses) {
    itemsByEntry.Modifiers = [
      ...itemsByEntry.Modifiers,
      ...view.triggered_curses.map((curse: any) => curse.curse)
    ];
  }
  
  // Determine the currently open entry from the URL pathname
  const location = useLocation();
  let openEntry: string | null = null;
  if (location.pathname === `/bz/${matchId}`) {
    openEntry = "Rooms";
  } else if (location.pathname === `/bz/${matchId}/goals`) {
    openEntry = "Goals";
  } else if (location.pathname === `/bz/${matchId}/modifiers`) {
    openEntry = "Modifiers";
  }
  
  // Call computeAsterisks to get the set of entries that need asterisks
  const asteriskEntries = computeAsterisks(storageKey, itemsByEntry, openEntry);
  
  // Render the menu with asterisks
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
            {asteriskEntries.has(link.name) && (
              <span title="New"> *</span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}