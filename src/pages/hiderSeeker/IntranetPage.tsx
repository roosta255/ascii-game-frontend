import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { Link } from "react-router-dom";
import { formatEnumName } from "../../functions/formatEnumName";

// The match's intranet data, as the backend describes it (milestone 34b).
export function IntranetPage() {
  const { mode, view, publicView, matchId } = useHsMatch();
  const currentView = mode === "PLAY" ? view : publicView;
  
  if (!currentView) {
    return <p>Loading...</p>;
  }

  const intranet = currentView.intranet;
  
  if (intranet == null) {
    return <p>The match has no intranet.</p>;
  }

  // Helper to format server type for display
  const formatServerType = (type: string) => {
    return type.toUpperCase();
  };

  // Helper to format functor type for display
  const formatFunctorType = (type: string) => {
    return type.toUpperCase();
  };

  // Helper to pluralize words
  const pluralize = (word: string, count: number) => {
    return count === 1 ? word : `${word}s`;
  };

  // Helper to render server links or "no server"
  const renderServerLinks = (serverIds: number[] | null | undefined) => {
    if (!serverIds || serverIds.length === 0) {
      return "no server";
    }
    return serverIds.map((id, i) => (
      <span key={id}>
        {i > 0 && ", "}
        <Link to={`/hs/${matchId}/servers/${id}`}>S{id}</Link>
      </span>
    ));
  };

  // Helper to render feeds list or "feeds nothing"
  const renderFeeds = (feeds: string[] | null | undefined) => {
    if (!feeds || feeds.length === 0) {
      return "feeds nothing";
    }
    return feeds.join(", ");
  };

  // Helper to render traits list or "None"
  const renderTraits = (traits: string[] | null | undefined) => {
    if (!traits || traits.length === 0) {
      return "None";
    }
    return traits.map(trait => formatEnumName(trait)).join(", ");
  };

  // Helper to render server links or "None"
  const renderServerLinksOrNone = (serverIds: number[] | null | undefined) => {
    if (!serverIds || serverIds.length === 0) {
      return "None";
    }
    return serverIds.map((id, i) => (
      <span key={id}>
        {i > 0 && ", "}
        <Link to={`/hs/${matchId}/servers/${id}`}>S{id}</Link>
      </span>
    ));
  };

  return (
    <>
      <div style={{ marginBottom: "1rem" }}>
        <h2>Template: {formatEnumName(intranet.template)}</h2>
      </div>
      
      <div>
        <h3>Business Metrics</h3>
        {intranet.metrics.map((metric: any) => (
          <div key={metric.name} style={{ display: "flex", justifyContent: "space-between", marginBottom: "0.5rem", overflowWrap: "anywhere" }}>
            <span>{formatEnumName(metric.name)}</span>
            <span>{metric.value}</span>
          </div>
        ))}
      </div>
      
      <div>
        <h3>Functors ({intranet.functors.length})</h3>
        {intranet.functors.map((functor: any) => (
          <div key={functor.slot} style={{ marginBottom: "1rem", padding: "0.5rem", border: "1px solid #ccc", borderRadius: "4px", overflowWrap: "anywhere" }}>
            <div>
              {formatFunctorType(functor.type)} [{functor.on ? "ON" : "OFF"}]
            </div>
            <div>
              {functor.pips} {pluralize("PIP", functor.pips)} · {renderServerLinks(functor.powered_by)} · {renderFeeds(functor.feeds)}
            </div>
            <details style={{ marginTop: "0.5rem" }}>
              <summary>Show details</summary>
              <div style={{ paddingLeft: "1rem" }}>
                <div><strong>Requires:</strong> {renderTraits(functor.required_traits)}</div>
                <div><strong>Restricted:</strong> {renderTraits(functor.restricted_traits)}</div>
                <div><strong>Eligible:</strong> {renderServerLinksOrNone(functor.eligible_server_ids)}</div>
              </div>
            </details>
          </div>
        ))}
      </div>
      
      <div>
        <h3>Active Servers ({(currentView.servers ?? []).length})</h3>
        {(currentView.servers ?? []).map((server: any) => (
          <div key={server.server_id} style={{ marginBottom: "1rem", padding: "0.5rem", border: "1px solid #ccc", borderRadius: "4px", overflowWrap: "anywhere" }}>
            <div>
              <Link to={`/hs/${matchId}/servers/${server.server_id}`}>S{server.server_id}</Link> · {formatServerType(server.type)}
            </div>
            <div>
              {server.pips_used}/{server.pips} PIPS · {(server.functor_slots ?? []).length} {pluralize("FUNCTOR", (server.functor_slots ?? []).length)}
            </div>
            <details style={{ marginTop: "0.5rem" }}>
              <summary>Traits and assignments</summary>
              <div style={{ paddingLeft: "1rem" }}>
                <div><strong>Traits:</strong> {renderTraits(server.traits)}</div>
                <div><strong>Serving:</strong> 
                  {(server.functor_slots ?? []).length > 0 ? (
                    server.functor_slots.map((slot: number) => {
                      const functor = intranet.functors.find((f: any) => f.slot === slot);
                      return functor ? (
                        <div key={slot}>{functor.on ? "[ON] " : "[OFF] "}{formatEnumName(functor.type)}</div>
                      ) : null;
                    })
                  ) : (
                    "None"
                  )}
                </div>
              </div>
            </details>
          </div>
        ))}
      </div>
    </>
  );
}