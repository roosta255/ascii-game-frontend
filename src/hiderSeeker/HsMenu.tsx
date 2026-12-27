import { useHsMatch } from "./HsMatchContext";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { computeAsterisks, hsNavNewsKey } from "./navNews";

// Back to the /hs match list, the hider-seeker main menu (milestone 27).
export function MainMenuButton() {
  const navigate = useNavigate();
  return <button onClick={() => navigate("/hs")}>Main menu</button>;
}

export function HsMenu() {
  const { matchId, mode, view, publicView, account } = useHsMatch();
  const location = useLocation();
  
  if (!matchId || !account) {
    return null;
  }
  
  // Helper to determine the items for each navigation entry
  const newsItems = (viewParam: any) => {
    if (!viewParam) return {};
    
    const itemsByEntry: Record<string, string[]> = {};
    
    // Goals entry gets IDs of open goals
    if (viewParam.goals) {
      itemsByEntry.Goals = viewParam.goals
        .filter((goal: any) => goal.status === 'OPEN')
        .map((goal: any) => `goal-${goal.goal_id}`);
    }
    
    // Rack entry gets server IDs
    if (viewParam.servers) {
      itemsByEntry.Rack = viewParam.servers
        .map((server: any) => `server-${server.server_id}`);
    }
    
    // Modifiers entry gets modifier IDs
    if (viewParam.modifiers) {
      itemsByEntry.Modifiers = viewParam.modifiers
        .map((modifier: any) => `modifier-${modifier.id}`);
    }
    
    return itemsByEntry;
  };
  
  // Determine which view to use based on mode
  const selectedView = mode === "PLAY" ? view : publicView;
  
  // Get the currently open entry from the pathname
  const openEntry = location.pathname.split('/').pop() || null;
  
  // Compute news asterisks when match has started and account is present
  let news = new Set<string>();
  
  // Only compute news if we have a valid view and match has started (not in lobby)
  const matchStarted = selectedView && selectedView.phase !== "LOBBY";
  if (matchStarted && account) {
    const itemsByEntry = newsItems(selectedView);
    news = computeAsterisks(
      hsNavNewsKey(matchId, account),
      itemsByEntry,
      openEntry,
      { forgetGone: ['Rack'] }
    );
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
