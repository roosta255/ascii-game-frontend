import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { Link, useLocation } from "react-router-dom";
import { formatEnumName } from "../../functions/formatEnumName";
import { useEffect, useRef, useState } from "react";
import { CARD_STYLE } from "../../hiderSeeker/cards";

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
  modifier_ids?: string[]; // Added for FE-490
}

interface IntranetData {
  template: string;
  metrics: Metric[];
  functors: Functor[];
  business_states?: string[]; // Added for FE-450
  modifier_ids?: string[]; // Added for FE-491
}

// The match's intranet data, as the backend describes it (milestone 34b).
export function IntranetPage() {
  const { mode, view, publicView, matchId } = useHsMatch();
  const currentView = mode === "PLAY" ? view : publicView;
  const location = useLocation();

  // Hooks run before the early returns below, in the same order on every render.
  // React state for tracking selections
  const [selectedMetricName, setSelectedMetricName] = useState<string | null>(null);
  const [selectedFunctorSlot, setSelectedFunctorSlot] = useState<number | null>(null);
  const functors: Functor[] | undefined = currentView?.intranet?.functors;
  // ?functor=<slot> selects that functor once per URL, when the intranet has
  // loaded (FE-453); later view refreshes keep the player's own selection.
  const appliedSearch = useRef<string | null>(null);
  useEffect(() => {
    if (!functors || appliedSearch.current === location.search) return;
    appliedSearch.current = location.search;
    const searchParams = new URLSearchParams(location.search);
    const functorParam = searchParams.get('functor');
    
    if (functorParam && !isNaN(Number(functorParam))) {
      const slot = parseInt(functorParam, 10);
      // Check if this functor exists
      const functorExists = !!functors?.some(f => f.slot === slot);
      if (functorExists) {
        setSelectedFunctorSlot(slot);
        // Scroll to the functor card after a short delay to ensure it's rendered
        setTimeout(() => {
          // Only attempt scrollIntoView in browser environments where document is available
          if (typeof document !== 'undefined' && document.getElementById) {
            const element = document.getElementById(`functor-card-${slot}`);
            if (element && typeof element.scrollIntoView === 'function') {
              element.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
          }
        }, 100);
      }
    }
  }, [location.search, functors]);
  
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

  // Milestone 53: functor and server cards are the puzzle-dungeon card
  // block, and still wrap long names (FE-418).
  const cardStyle = { ...CARD_STYLE, overflowWrap: "anywhere" as const };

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



  // Handle metric selection
  const handleMetricSelect = (metricName: string) => {
    if (selectedMetricName === metricName) {
      // If clicking the same metric again, deselect it
      setSelectedMetricName(null);
      setSelectedFunctorSlot(null);
    } else {
      // Select this metric and clear functor selection
      setSelectedMetricName(metricName);
      setSelectedFunctorSlot(null);
    }
  };

  // Handle functor selection
  const handleFunctorSelect = (functorSlot: number) => {
    if (selectedFunctorSlot === functorSlot) {
      // If clicking the same functor again, deselect it
      setSelectedMetricName(null);
      setSelectedFunctorSlot(null);
    } else {
      // Select this functor and clear metric selection
      setSelectedFunctorSlot(functorSlot);
      setSelectedMetricName(null);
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
    if (selectedMetricName === null) return false;
    
    const functorsFeedingThisMetric = getFunctorsFeedingMetric(metricName);
    // Check if any of the functors feeding this metric is the one we're checking
    return functorsFeedingThisMetric.some(f => f.slot === functorSlot);
  };

  // Check if a metric is related to the selected functor
  const isMetricRelatedToFunctor = (metricName: string, functorSlot: number) => {
    if (selectedFunctorSlot === null) return false;
    
    const selectedFunctor = intranet.functors.find(f => f.slot === functorSlot);
    if (!selectedFunctor) return false;
    
    // Check if this metric is fed by the selected functor
    return selectedFunctor.feeds?.includes(metricName);
  };

  // Determine if a metric block is selected
  const isMetricSelected = (metricName: string) => {
    return selectedMetricName === metricName;
  };

  // Helper to render modifier information for a functor or intranet
  const renderModifiers = (modifierIds: string[] | undefined, modifiersArray: any[]) => {
    if (!modifierIds || modifierIds.length === 0) {
      return null;
    }

    return (
      <div style={{ marginTop: "0.5rem", paddingLeft: "1rem" }}>
        {modifierIds.map((id, index) => {
          // Find the modifier by id in the array
          const modifier = modifiersArray.find(mod => mod.name === id);
          if (!modifier) return null;
          
          return (
            <div key={index} style={{ marginBottom: "0.5rem" }}>
              <div>
                <Link to={`/hs/${matchId}/modifiers?focus=${id}`}>
                  {modifier.title}{!modifier.enabled && " (off)"}
                </Link>
              </div>
              <div>{modifier.trigger}</div>
              {modifier.effects?.map((effect: any, effectIndex: number) => (
                <div key={effectIndex}>
                  {effect.text}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    );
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
          
          // Determine if this metric block is selected
          const isMetricSelectedValue = isMetricSelected(metric.name);
          
          return (
            <button
              key={metric.name}
              style={{ 
                ...CARD_STYLE,
                display: "flex", 
                flexDirection: "column", 
                width: "100%",
                boxSizing: "border-box",
                overflowWrap: "anywhere",
                border: isMetricSelectedValue ? "2px solid #007bff" : CARD_STYLE.border,
                backgroundColor: isMetricSelectedValue ? "#e6f0ff" : "transparent"
              }}
              aria-pressed={isMetricSelectedValue}
              data-related={isRelated ? "true" : undefined}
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
          // Related while a metric is selected and this functor feeds it (FE-451).
          const isRelatedToMetric = selectedMetricName !== null && !!functor.feeds?.includes(selectedMetricName);

          return (
            <div 
              key={functor.slot} 
              id={`functor-card-${functor.slot}`}
              style={{ 
                ...cardStyle,
                border: isSelected ? "2px solid #007bff" : CARD_STYLE.border,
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
              {/* Render functor modifiers if they exist */}
              {functor.modifier_ids && renderModifiers(functor.modifier_ids, currentView.modifiers || [])}
            </div>
          );
        })}
      </div>
      
      {/* Intranet modifiers section */}
      {intranet.modifier_ids && intranet.modifier_ids.length > 0 && (
        <div>
          <h3>Intranet modifiers</h3>
          {renderModifiers(intranet.modifier_ids, currentView.modifiers || [])}
        </div>
      )}
    </>
  );
}