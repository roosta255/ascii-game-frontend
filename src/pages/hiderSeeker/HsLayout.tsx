import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { Outlet, Link } from "react-router-dom";
import { connectionCounts } from "../../hiderSeeker/statusLine";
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
  
  // Render status header based on mode and view
  const isHider = mode === "PLAY";
  
  // Milestone 51: the event log tops the header.
  return (
    <div style={{ padding: 16, width: "100%", maxWidth: PHONE_WIDTH_PX, boxSizing: "border-box" }}>
      <EventLog lines={eventLogLines(selectedView, isHider ? selectedView.hider_id : null)} />
      {isHider ? (
        <>
          <p>T{selectedView.tick} — {selectedView.phase}</p>
          <p>AP: {selectedView.self.action_points} / {selectedView.rules.ap_cap}</p>
          <p>Connections: {connectionCounts(selectedView).inUse} / {connectionCounts(selectedView).total} used</p>
          <p>LOA: {selectedView.self.loa}</p>
          <p>{selectedView.self.connected_server_ids && selectedView.self.connected_server_ids.length > 0 
            ? `Connected: ${selectedView.self.connected_server_ids.map((id: number) => `S${id}`).join(', ')}`
            : 'Connected: none'
          }</p>
        </>
      ) : (
        <>
          <p>T{selectedView.tick} — {selectedView.phase}</p>
          <p>Watching</p>
        </>
      )}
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
