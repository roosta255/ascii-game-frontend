import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { Link } from "react-router-dom";
import { formatEnumName } from "../../functions/formatEnumName";

// Define types for our data structures
interface Metric {
  name: string;
  value: number;
  min: number;
  max: number;
}

interface Functor {
  slot: number;
  type: string;
  on: boolean;
  pips: number;
  server_ids: number[];
  powered_by: number[];
  required_traits: string[];
  restricted_traits: string[];
  eligible_server_ids: number[];
  feeds: string[];
}

interface IntranetData {
  template: string;
  metrics: Metric[];
  functors: Functor[];
}

// The match's intranet data, as the backend describes it (milestone 34b).
export function IntranetPage() {
  const { mode, view, publicView, matchId } = useHsMatch();
  const currentView = mode === "PLAY" ? view : publicView;
  
  if (!currentView) {
    return <p>Loading...</p>;
  }

  const intranet: IntranetData | null = currentView.intranet;
  
  if (intranet == null) {
    return <p>The match has no intranet.</p>;
  }

  // Functor and server types are shown in capitals, as words (FE-413).
  const formatServerType = (type: string) => formatEnumName(type).toUpperCase();
  const formatFunctorType = (type: string) => formatEnumName(type).toUpperCase();

  // "1 PIP", "2 PIPS"; "1 FUNCTOR", "2 FUNCTORS".
  const pluralize = (word: string, count: number) => (count === 1 ? word : `${word}S`);

  // Cards are separated by a subtle line, not boxed (FE-418).
  const cardStyle = { padding: "0.5rem 0", borderTop: "1px solid #ccc", overflowWrap: "anywhere" as const };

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
    return feeds.map(feed => formatEnumName(feed)).join(", ");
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

  // Helper to create the visual indicator (8 characters)
  const renderIndicator = (value: number, max: number) => {
    const indicator = [];
    for (let i = 0; i < max; i++) {
      indicator.push(i < value ? "●" : "○");
    }
    return indicator.join("");
  };

  // Helper to find functors that feed a specific metric
  const getFunctorsFeedingMetric = (metricName: string) => {
    return intranet.functors.filter((functor: Functor) => 
      functor.feeds && functor.feeds.includes(metricName)
    );
  };

  return (
    <>
      <div style={{ marginBottom: "1rem" }}>
        <h2>Template: {formatEnumName(intranet.template)}</h2>
      </div>
      
      <div>
        <h3>Business Metrics</h3>
        {intranet.metrics.map((metric: Metric) => (
          <div key={metric.name} style={{ display: "flex", flexDirection: "column", marginBottom: "0.5rem", overflowWrap: "anywhere" }}>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{formatEnumName(metric.name)}</span>
              <span>{metric.value} / {metric.max}</span>
            </div>
            <div style={{ display: "flex", justifyContent: "space-between" }}>
              <span>{renderIndicator(metric.value, metric.max)}</span>
            </div>
            <div style={{ marginTop: "0.25rem" }}>
              <span>Fed by: {getFunctorsFeedingMetric(metric.name).length > 0 
                ? getFunctorsFeedingMetric(metric.name).map((functor: Functor) => 
                    `${formatFunctorType(functor.type)} [${functor.on ? "ON" : "OFF"}]`
                  ).join(", ")
                : "nothing"
              }</span>
            </div>
          </div>
        ))}
      </div>
      
      <div>
        <h3>Functors ({intranet.functors.length})</h3>
        {intranet.functors.map((functor: Functor) => (
          <div key={functor.slot} style={cardStyle}>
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
    </>
  );
}