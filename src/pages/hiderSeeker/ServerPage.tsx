import { useParams } from 'react-router-dom';
import { useHsMatch } from '../../hiderSeeker/HsMatchContext';
import { lightsLine, goalsNeedingServer, serverAccess, connectedServerIds } from '../../hiderSeeker/rack';
import { moveBlockedReason } from '../../hiderSeeker/statusLine';
import { Link, useNavigate } from 'react-router-dom';
import Sparkline from '../../hiderSeeker/Sparkline';
import { METRIC_ORDER } from '../../hiderSeeker/viewText';
import { formatEnumName } from '../../functions/formatEnumName';
import { availableText, connectionsAvailableText } from '../../hiderSeeker/available';
import { CARD_TABLE_STYLE, CARD_HEAD_ROW_STYLE, CARD_HEAD_CELL_STYLE, CARD_ROW_STYLE, CARD_CELL_STYLE } from "../../hiderSeeker/cards";

export function ServerPage() {
  const { serverId: serverIdParam } = useParams<{ serverId: string }>();
  const n = parseInt(serverIdParam || '0', 10);
  
  const { mode, view, publicView, run, client } = useHsMatch();
  const navigate = useNavigate();
  
  // Determine the server object based on mode
  let server;
  if (mode === "PLAY") {
    server = view.servers.find((s: any) => s.server_id === n);
  } else {
    server = publicView.servers.find((s: any) => s.server_id === n);
  }
  
  // If server is not found, render inactive server message
  if (!server) {
    return <h2>Server {n} is not active.</h2>;
  }
  
  const isHider = mode === "PLAY";
  const matchId = (isHider ? view : publicView).match_id;

  // The server's intranet details (FE-420); none when the match has no intranet.
  const intranet = (isHider ? view : publicView)?.intranet;
  const functorLabel = (slot: number): string | null => {
    const functor = intranet?.functors?.find((f: any) => f.slot === slot);
    return functor ? `${formatEnumName(functor.type).toUpperCase()} [${functor.on ? "ON" : "OFF"}]` : null;
  };
  const served = (server.functor_slots ?? []).map(functorLabel).filter(Boolean);
  const intranetLines = server.type == null ? null : (
    <>
      <p>Type: {formatEnumName(server.type).toUpperCase()}</p>
      <p>Pips: {server.pips_used} / {server.pips}</p>
      <p>Traits: {server.traits?.length ? server.traits.map((trait: string) => formatEnumName(trait)).join(", ") : "None"}</p>
      <p>Serving: {served.length ? served.map((label: string, index: number) => (
        <span key={index}>
          {index > 0 && ", "}
          <Link to={`/hs/${matchId}/intranet?functor=${server.functor_slots[index]}`}>{label}</Link>
        </span>
      )) : "None"}</p>
    </>
  );
  
  // Get move blocked reason and access info for hiders
  let reason = null;
  let access = null;
  let goals = [];
  
  if (isHider && view) {
    reason = moveBlockedReason(view);
    access = serverAccess(view, n);
    goals = goalsNeedingServer(view, n);
  }
  
  // If move is blocked or match is complete, show the reason and skip hider-only content
  if ((reason !== null || (view && view.phase === 'COMPLETE')) && isHider) {
    return (
      <>
        <h2>Server {n}</h2>
        {intranetLines}
        <p>{lightsLine(server.lights)}</p>
        {server.metrics !== null && (
          <table style={CARD_TABLE_STYLE}>
            <thead>
              <tr style={CARD_HEAD_ROW_STYLE}><th style={CARD_HEAD_CELL_STYLE}>Metric</th><th style={CARD_HEAD_CELL_STYLE}>Current</th><th style={CARD_HEAD_CELL_STYLE}>History</th></tr>
            </thead>
            <tbody>
              {METRIC_ORDER.map((metric: string) => (
                <tr key={metric} style={CARD_ROW_STYLE}>
                  <td style={CARD_CELL_STYLE}>{metric.charAt(0).toUpperCase() + metric.slice(1)}</td>
                  <td style={CARD_CELL_STYLE}>{server.metrics[metric]}</td>
                  <td style={CARD_CELL_STYLE}><Sparkline values={[...server.history.map((f: any) => f[metric]), server.metrics[metric]]} label={`${metric} history`} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {server.metrics === null && (
          <p>Connect to see this server's metrics.</p>
        )}
        <p>{reason || "No moves: the match is over."}</p>
      </>
    );
  }
  
  // Hider-only content
  let onItLine = null;
  if (isHider && view) {
    // Check if the hider is connected to this server
    if (connectedServerIds(view.self).includes(n)) {
      onItLine = <p>On it: You</p>;
    } else {
      const teammatesOnServer = view.team.filter((t: any) => connectedServerIds(t).includes(n));
      if (teammatesOnServer.length > 0) {
        const teammateNames = teammatesOnServer.map((t: any) => `hider ${t.hider_id}`).join(', ');
        onItLine = <p>On it: {teammateNames}</p>;
      } else {
        onItLine = <p>On it: nobody you know of</p>;
      }
    }
  }
  
  // Render the main content
  return (
    <>
      <h2>Server {n}</h2>
      {intranetLines}
      <p>{lightsLine(server.lights)}</p>
      
      {isHider && view && onItLine}
      
      {isHider && view && (
        <p>
          Goals that need it:{" "}
          {goals.length === 0
            ? "none"
            : goals.map((id: number, i: number) => (
                <span key={id}>
                  {i > 0 && ", "}
                  <Link to={`/hs/${matchId}/goals/${id}`}>#{id}</Link>
                </span>
              ))}
        </p>
      )}
      
      {server.metrics !== null ? (
        <table style={CARD_TABLE_STYLE}>
          <thead>
            <tr style={CARD_HEAD_ROW_STYLE}><th style={CARD_HEAD_CELL_STYLE}>Metric</th><th style={CARD_HEAD_CELL_STYLE}>Current</th><th style={CARD_HEAD_CELL_STYLE}>History</th></tr>
          </thead>
          <tbody>
            {METRIC_ORDER.map((metric: string) => (
              <tr key={metric} style={CARD_ROW_STYLE}>
                <td style={CARD_CELL_STYLE}>{metric.charAt(0).toUpperCase() + metric.slice(1)}</td>
                <td style={CARD_CELL_STYLE}>{server.metrics[metric]}</td>
                <td style={CARD_CELL_STYLE}><Sparkline values={[...server.history.map((f: any) => f[metric]), server.metrics[metric]]} label={`${metric} history`} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>Connect to see this server's metrics.</p>
      )}
      
      {isHider && view && access === "DISCONNECTED" && (
        <>
          <button disabled={view.team_connections === 0}
            onClick={() => run(() => client.submitMove(view.match_id, view.self.account, view.revision, "PLAY", { type: "CONNECT", server_id: n }))}>
            Connect ({connectionsAvailableText(view)})
          </button>
        </>
      )}
      
      {isHider && view && access === "HERE" && (
        <div>
          <button onClick={() => navigate(`/hs/${matchId}/servers/${n}/actions`)}>Act on this server</button>
        </div>
      )}
      
      {isHider && view && (
        <div>
          <button disabled={view.self.loa < 1}
            onClick={() => run(() => client.submitMove(view.match_id, view.self.account, view.revision, "PLAY", { type: "REMOVE_SERVER", server_id: n }))}>
            Remove server ({availableText(view, ["LOA"])})
          </button>
        </div>
      )}
    </>
  );
}