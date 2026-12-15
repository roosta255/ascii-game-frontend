import { useHsMatch } from "../../hiderSeeker/HsMatchContext";
import { useState, useEffect } from "react";
import { formatEnumName } from "../../functions/formatEnumName";
import { CARD_STYLE } from "../../hiderSeeker/cards";

export function HsLobby() {
  const { match, account, client, act, error } = useHsMatch();
  const [intranets, setIntranets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorLoading, setErrorLoading] = useState(false);

  // Fetch intranet catalog
  useEffect(() => {
    const fetchIntranets = async () => {
      try {
        const response = await client.listIntranets();
        if (response.status === 200 && response.body?.intranets) {
          setIntranets(response.body.intranets);
        } else {
          setErrorLoading(true);
        }
      } catch (err) {
        setErrorLoading(true);
      } finally {
        setLoading(false);
      }
    };

    fetchIntranets();
  }, [client]);

  if (!match) {
    return null;
  }

  const isJoined = match.hiders.some((hider: any) => hider.account === account);
  
  // Handle intranet change
  const handleIntranetChange = async (event: React.ChangeEvent<HTMLSelectElement>) => {
    const newIntranet = event.target.value;
    if (match.host === account && newIntranet !== (match.intranet || "RANDOM")) {
      try {
        await act(() => client.setMatchIntranet(match.match_id, account, match.revision, newIntranet));
        // The UI will be refreshed automatically by the context update
      } catch (err) {
        // Error handling is done by the act wrapper
      }
    }
  };

  return (
    <div>
      <p>Match {match.match_id}, lobby</p>
      
      {/* Intranet dropdown */}
      <div style={{ marginBottom: "1rem" }}>
        <label htmlFor="intranet-select">Intranet:</label>
        <select 
          id="intranet-select"
          value={match.intranet || "RANDOM"}
          onChange={handleIntranetChange}
          disabled={match.host !== account ? true : loading || errorLoading}
        >
          {errorLoading || intranets.length === 0 ? (
            <>
              <option value={match.intranet || "RANDOM"}>{formatEnumName(match.intranet || "RANDOM")}</option>
            </>
          ) : (
            <>
              <option value="RANDOM">Random</option>
              {intranets.map((intranet) => (
                <option key={intranet.name} value={intranet.name}>
                  {formatEnumName(intranet.name)}
                </option>
              ))}
            </>
          )}
        </select>
      </div>
      
      {/* Milestone 53: each hider row is a puzzle-dungeon card. */}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {match.hiders.map((hider: any, index: number) => (
          <li key={index} style={CARD_STYLE}>Hider {hider.hider_id}: {hider.account ?? "open"}</li>
        ))}
      </ul>
      
      {!isJoined && (
        <button onClick={() => act(() => client.joinMatch(match.match_id, account, match.revision))}>
          Join
        </button>
      )}
      
      {match.host === account && (
        <button onClick={() => act(() => client.startMatch(match.match_id, account, match.revision))}>
          Start
        </button>
      )}
      
      {error && <p style={{ color: "red" }}>{error}</p>}
    </div>
  );
}