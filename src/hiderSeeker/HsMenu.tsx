import { useHsMatch } from "./HsMatchContext";
import { Link, useNavigate } from "react-router-dom";

// Back to the /hs match list, the hider-seeker main menu (milestone 27).
export function MainMenuButton() {
  const navigate = useNavigate();
  return <button onClick={() => navigate("/hs")}>Main menu</button>;
}

export function HsMenu() {
  const { matchId, mode } = useHsMatch();
  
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
    { name: "Events", href: `/hs/${matchId}/events` },
    { name: "Last result", href: `/hs/${matchId}/result` },
    { name: "Json", href: `/hs/${matchId}/json` },
    { name: "Main Menu", href: `/hs` }
  ];
  
  const spectatorLinks = [
    { name: "Hub", href: `/hs/${matchId}` },
    { name: "Player", href: `/hs/${matchId}/player` },
    { name: "Team", href: `/hs/${matchId}/team` },
    { name: "Intranet", href: `/hs/${matchId}/intranet` },
    { name: "Modifiers", href: `/hs/${matchId}/modifiers` },
    { name: "Events", href: `/hs/${matchId}/events` },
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
          </li>
        ))}
      </ul>
    </>
  );
}
