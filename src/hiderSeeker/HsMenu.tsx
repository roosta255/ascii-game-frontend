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
  
  // For a hider the links are exactly:
  // - Hub (/hs/<matchId>)
  // - Goals (/hs/<matchId>/goals)
  // - Last result (/hs/<matchId>/result)
  // - Rack (/hs/<matchId>/rack)
  // - Player (/hs/<matchId>/player)
  // - Team (/hs/<matchId>/team)
  // - Events (/hs/<matchId>/events)
  // - JSON (/hs/<matchId>/json)
  // - Modifiers (/hs/<matchId>/modifiers)
  // - Intranet (/hs/<matchId>/intranet)
  // For a spectator the links are exactly:
  // - Hub (/hs/<matchId>)
  // - Player (/hs/<matchId>/player) - labeled "Hiders"
  // - Team (/hs/<matchId>/team) - labeled "Hiders"
  // - Events (/hs/<matchId>/events)
  // - JSON (/hs/<matchId>/json)
  // - Modifiers (/hs/<matchId>/modifiers)
  // - Intranet (/hs/<matchId>/intranet)
  
  return (
    <nav>
      <MainMenuButton />{" "}
      <Link to={`/hs/${matchId}`}>Hub</Link> | 
      {mode === "PLAY" ? (
        <>
          {" "}
          <Link to={`/hs/${matchId}/goals`}>Goals</Link> | 
          <Link to={`/hs/${matchId}/rack`}>Rack</Link> | 
          <Link to={`/hs/${matchId}/player`}>Player</Link> | 
          <Link to={`/hs/${matchId}/team`}>Team</Link> | 
          <Link to={`/hs/${matchId}/result`}>Last result</Link> | 
          <Link to={`/hs/${matchId}/events`}>Events</Link> | 
          <Link to={`/hs/${matchId}/json`}>JSON</Link> | 
          <Link to={`/hs/${matchId}/modifiers`}>Modifiers</Link> | 
          <Link to={`/hs/${matchId}/intranet`}>Intranet</Link> | 
        </>
      ) : (
        <>
          {" "}
          <Link to={`/hs/${matchId}/player`}>Hiders</Link> | 
          <Link to={`/hs/${matchId}/team`}>Hiders</Link> | 
          <Link to={`/hs/${matchId}/events`}>Events</Link> | 
          <Link to={`/hs/${matchId}/json`}>JSON</Link> | 
          <Link to={`/hs/${matchId}/modifiers`}>Modifiers</Link> | 
          <Link to={`/hs/${matchId}/intranet`}>Intranet</Link> | 
        </>
      )}
    </nav>
  );
}
