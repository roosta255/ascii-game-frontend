import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { Link, useLocation } from "react-router-dom";
import { formatEnumName } from "../../functions/formatEnumName";
import { useEffect, useState } from "react";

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
  business_states?: string[]; // Added for FE-450
}

// The match's intranet data, as the backend describes it (milestone 34b).
export function IntranetPage() {
  const { mode, view, publicView, matchId } = useHsMatch();
  const currentView = mode === "PLAY" ? view : publicView;
  const location = useLocation();
  
  if (!currentView) {
    return <p>Loading...</p>;
  }

  const intranet: IntranetData | null = currentView.intranet;
  
  if (intranet == null) {
    return <p>The match has no intranet.</p>;
  }

  // Functor and server types are shown in capitals, as words (FE-413).
  const formatServerType = (type: string) => formatEnumName(type).toUpperCase();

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

  // React state for tracking selections
  const [selectedMetricSlot, setSelectedMetricSlot] = useState<number | null>(null);
  const [selectedFunctorSlot, setSelectedFunctorSlot] = useState<number | null>(null);

  // Handle URL parameter on component mount
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const functorParam = searchParams.get('functor');
    
    if (functorParam && !isNaN(Number(functorParam))) {
      const slot = parseInt(functorParam, 10);
      // Check if this functor exists
      const functorExists = intranet.functors.some(f => f.slot === slot);
      if (functorExists) {
        setSelectedFunctorSlot(slot);
        // Scroll to the functor card after a short delay to ensure it's rendered
        setTimeout(() => {
          const element = document.getElementById(`functor-card-${slot}`);
          if (element) {
            element.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 100);
      }
    }
  }, [location.search, intranet.functors]);

  // Handle metric selection
  const handleMetricSelect = (metricName: string) => {
    if (selectedMetricSlot !== null) {
      // If clicking the same metric again, deselect it
      setSelectedMetricSlot(null);
      setSelectedFunctorSlot(null);
    } else {
      // Select this metric and clear functor selection
      // Find the first functor that feeds this metric to set as selected
      const functors = getFunctorsFeedingMetric(metricName);
      if (functors.length > 0) {
        setSelectedMetricSlot(functors[0].slot);
        setSelectedFunctorSlot(null);
      }
    }
  };

  // Handle functor selection
  const handleFunctorSelect = (functorSlot: number) => {
    if (selectedFunctorSlot === functorSlot) {
      // If clicking the same functor again, deselect it
      setSelectedMetricSlot(null);
      setSelectedFunctorSlot(null);
    } else {
      // Select this functor and clear metric selection
      setSelectedFunctorSlot(functorSlot);
      setSelectedMetricSlot(null);
    }
  };

  // Get business states for display (FE-450)
  const getBusinessStatesDisplay = () => {
    if (!intranet.business_states || intranet.business_states.length === 0) {
      return "Normal";
    }
    return intranet.business_states.map(state => formatEnumName(state)).join(", ");
  };

  // Check if a functor is related to the selected metric
  const isFunctorRelatedToMetric = (functorSlot: number, metricName: string) => {
    if (selectedMetricSlot === null) return false;
    
    const selectedFunctor = intranet.functors.find(f => f.slot === selectedMetricSlot);
    if (!selectedFunctor) return false;
    
    return selectedFunctor.feeds?.includes(metricName);
  };

  // Check if a metric is related to the selected functor
  const isMetricRelatedToFunctor = (metricName: string, functorSlot: number) => {
    if (selectedFunctorSlot === null) return false;
    
    const selectedFunctor = intranet.functors.find(f => f.slot === functorSlot);
    if (!selectedFunctor) return false;
    
    return selectedFunctor.feeds?.includes(metricName);
  };

  return (
    <>
      <div style={{ marginBottom: "1rem" }}>
        <h2>Template: {formatEnumName(intranet.template)}</h2>
      </div>
      
      <div>
        <h3>Business Metrics</h3>
        {/* FE-450: Add Company state line */}
        <div style={{ marginBottom: "0.5rem", overflowWrap: "anywhere" }}>
          Company state: {getBusinessStatesDisplay()}
        </div>
        {intranet.metrics.map((metric: Metric) => {
          const isRelated = selectedFunctorSlot !== null && 
            isMetricRelatedToFunctor(metric.name, selectedFunctorSlot);
          
          // Find the functor that feeds this metric to determine if it's selected
          const functorsFeedingThisMetric = getFunctorsFeedingMetric(metric.name);
          const isMetricSelected = functorsFeedingThisMetric.length > 0 && 
            functorsFeedingThisMetric[0].slot === selectedMetricSlot;
          
          return (
            <button
              key={metric.name}
              style={{ 
                display: "flex", 
                flexDirection: "column", 
                marginBottom: "0.5rem", 
                overflowWrap: "anywhere",
                border: isMetricSelected ? "2px solid #007bff" : "none",
                backgroundColor: isMetricSelected ? "#e6f0ff" : "transparent"
              }}
              aria-pressed={isMetricSelected}
              onClick={() => handleMetricSelect(metric.name)}
            >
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
                      `${formatEnumName(functor.type)} [${functor.on ? "ON" : "OFF"}]`
                    ).join(", ")
                  : "nothing"
                }</span>
              </div>
            </button>
          );
        })}
      </div>
      
      <div>
        <h3>Functors ({intranet.functors.length})</h3>
        {intranet.functors.map((functor: Functor) => {
          const isSelected = selectedFunctorSlot === functor.slot;
          
          // Check if this functor is related to any selected metric
          let isRelatedToMetric = false;
          if (selectedMetricSlot !== null) {
            // Find the metric that this functor feeds and check if it's the selected one
            for (const metric of intranet.metrics) {
              if (functor.feeds?.includes(metric.name)) {
                const functorsFeedingThisMetric = getFunctorsFeedingMetric(metric.name);
                if (functorsFeedingThisMetric.length > 0 && 
                    functorsFeedingThisMetric[0].slot === selectedMetricSlot) {
                  isRelatedToMetric = true;
                  break;
                }
              }
            }
          }
          
          return (
            <div 
              key={functor.slot} 
              id={`functor-card-${functor.slot}`}
              style={{ 
                ...cardStyle,
                border: isSelected ? "2px solid #007bff" : "none",
                backgroundColor: isSelected ? "#e6f0ff" : "transparent"
              }}
              data-related={isRelatedToMetric ? "true" : undefined}
            >
              <button
                style={{ 
                  background: "none", 
                  border: "none", 
                  padding: 0, 
                  margin: 0,
                  width: "100%",
                  textAlign: "left",
                  fontWeight: "bold"
                }}
                aria-pressed={isSelected}
                onClick={() => handleFunctorSelect(functor.slot)}
              >
                {formatEnumName(functor.type).toUpperCase()} [{functor.on ? "ON" : "OFF"}]
              </button>
              <div>
                {functor.pips} {pluralize("PIP", functor.pips)} · {renderServerLinks(functor.powered_by)} · {renderFeeds(functor.feeds)}
              </div>
              <details 
                style={{ marginTop: "0.5rem" }}
                open={isSelected}
              >
                <summary>Show details</summary>
                <div style={{ paddingLeft: "1rem" }}>
                  <div><strong>Requires:</strong> {renderTraits(functor.required_traits)}</div>
                  <div><strong>Restricted:</strong> {renderTraits(functor.restricted_traits)}</div>
                  <div><strong>Eligible:</strong> {renderServerLinksOrNone(functor.eligible_server_ids)}</div>
                </div>
              </details>
            </div>
          );
        })}
      </div>
    </>
  );
}