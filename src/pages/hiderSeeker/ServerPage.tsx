import { useParams } from 'react-router-dom';
import { useHsMatch } from '../../hiderSeeker/HsMatchContext';
import { lightsLine, goalsNeedingServer, serverAccess, connectedServerIds } from '../../hiderSeeker/rack';
import { moveBlockedReason } from '../../hiderSeeker/statusLine';
import { Link, useNavigate } from 'react-router-dom';
import Sparkline from '../../hiderSeeker/Sparkline';
import { METRIC_ORDER } from '../../hiderSeeker/viewText';
import { formatEnumName } from '../../functions/formatEnumName';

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
    // Render intranet info lines if server has type
    let intranetLines = null;
    if (server.type !== null) {
      const formatServerType = (type: string) => formatEnumName(type).toUpperCase();
      const formatFunctorType = (type: string) => formatEnumName(type).toUpperCase();
      
      const pipsLine = `Pips: ${server.pips_used} / ${server.pips}`;
      const typeLine = `Type: ${formatServerType(server.type)}`;
      
      // Traits line
      let traitsLine = "Traits: None";
      if (server.traits && server.traits.length > 0) {
        traitsLine = `Traits: ${server.traits.map((trait: string) => formatEnumName(trait)).join(", ")}`;
      }
      
      // Serving line
      let servingLine = "Serving: None";
      if (server.functor_slots && server.functor_slots.length > 0 && view.intranet?.functors) {
        const servedFunctors = server.functor_slots.map((slot: number) => {
          const functor = view.intranet.functors?.find((f: any) => f.slot === slot);
          if (functor) {
            return `${formatFunctorType(functor.type)} [${functor.on ? "ON" : "OFF"}]`;
          }
          return null;
        }).filter(Boolean);
        
        if (servedFunctors.length > 0) {
          servingLine = `Serving: ${servedFunctors.join(", ")}`;
        }
      }
      
      intranetLines = (
        <>
          <p>{typeLine}</p>
          <p>{pipsLine}</p>
          <p>{traitsLine}</p>
          <p>{servingLine}</p>
        </>
      );
    }
    
    return (
      <>
        <h2>Server {n}</h2>
        {intranetLines}
        <p>{lightsLine(server.lights)}</p>
        {server.metrics !== null && (
          <table>
            <thead>
              <tr><th>Metric</th><th>Current</th><th>History</th></tr>
            </thead>
            <tbody>
              {METRIC_ORDER.map((metric: string) => (
                <tr key={metric}>
                  <td>{metric.charAt(0).toUpperCase() + metric.slice(1)}</td>
                  <td>{server.metrics[metric]}</td>
                  <td><Sparkline values={[...server.history.map((f: any) => f[metric]), server.metrics[metric]]} label={`${metric} history`} /></td>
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
      {/* Render intranet info lines if server has type */}
      {server.type !== null && (
        <>
          <p>{`Type: ${formatEnumName(server.type).toUpperCase()}`}</p>
          <p>{`Pips: ${server.pips_used} / ${server.pips}`}</p>
          <p>{server.traits && server.traits.length > 0 ? `Traits: ${server.traits.map((trait: string) => formatEnumName(trait)).join(", ")}` : "Traits: None"}</p>
          <p>
            {server.functor_slots && server.functor_slots.length > 0 && view.intranet?.functors 
              ? `Serving: ${server.functor_slots.map((slot: number) => {
                  const functor = view.intranet?.functors?.find((f: any) => f.slot === slot);
                  return functor ? `${formatEnumName(functor.type).toUpperCase()} [${functor.on ? "ON" : "OFF"}]` : null;
                }).filter(Boolean).join(", ")}`
              : "Serving: None"}
          </p>
        </>
      )}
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
        <table>
          <thead>
            <tr><th>Metric</th><th>Current</th><th>History</th></tr>
          </thead>
          <tbody>
            {METRIC_ORDER.map((metric: string) => (
              <tr key={metric}>
                <td>{metric.charAt(0).toUpperCase() + metric.slice(1)}</td>
                <td>{server.metrics[metric]}</td>
                <td><Sparkline values={[...server.history.map((f: any) => f[metric]), server.metrics[metric]]} label={`${metric} history`} /></td>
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
            onClick={() => run(() => client.submitMove(view.match_id, view.self.account, view.revision, "PLAY", { type: "CONNECT", server_id: n }), `servers/${n}`)}>
            Connect (uses 1 of {view.team_connections} team connections)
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
          <button onClick={() => navigate(`/hs/${matchId}/servers/${n}/remove`)}>Remove server (1 LOA)</button>
        </div>
      )}
    </>
  );
}