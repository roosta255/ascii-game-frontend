import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { Outlet, Link } from "react-router-dom";
import { EventLog } from "../../hiderSeeker/EventLog";
import { eventLogLines, PHONE_WIDTH_PX } from "../../hiderSeeker/eventLog";
import { HsMenu } from "../../hiderSeeker/HsMenu";
import { HsLobby } from "./HsLobby";
import { HsMatchProvider } from "../../hiderSeeker/HsMatchContext";

export function HsLayout() {
  // This component now wraps its children in HsMatchProvider
  return (
    <HsMatchProvider>
      <LayoutContent />
    </HsMatchProvider>
  );
}

function LayoutContent() {
  const { match, mode, error, view, publicView } = useHsMatch();
  
  if (match === null) {
    return (
      <div style={{ padding: 16 }}>
        <div>{error ?? "Loading..."}</div>
        <Link to="/hs">Main Menu</Link>
      </div>
    );
  }
  
  if (mode === "LOBBY") {
    return (
      <div style={{ padding: 16 }}>
        <HsLobby />
        <Link to="/hs">Main Menu</Link>
      </div>
    );
  }
  
  // Select the correct view based on mode
  const selectedView = mode === "PLAY" ? view : publicView;
  
  // If the selected view is null, render loading placeholder
  if (selectedView === null) {
    return (
      <div style={{ padding: 16 }}>
        <div>Loading...</div>
        <Link to="/hs">Main Menu</Link>
      </div>
    );
  }
  
  // Milestone 51: the header is the event log.
  const isHider = mode === "PLAY";
  
  return (
    <div style={{ padding: 16, width: "100%", maxWidth: PHONE_WIDTH_PX, boxSizing: "border-box" }}>
      <EventLog lines={eventLogLines(selectedView, isHider ? selectedView.hider_id : null)} />
      <Outlet />
      {error && <p style={{ color: "red" }}>{error}</p>}
      <HsMenu />
    </div>
  );
}

export function HiderOnly({ children }: { children: React.ReactNode }) {
  const { mode } = useHsMatch();
  
  if (mode === "PLAY") {
    return <>{children}</>;
  }
  
  return <p>Only hiders in this match can see this page.</p>;
}
