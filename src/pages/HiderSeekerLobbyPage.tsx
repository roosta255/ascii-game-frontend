import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { createHsClient } from "../hiderSeeker/hsApi";
import { useAuth } from "../AuthContext";
import { formatEnumName } from "../functions/formatEnumName";

const client = createHsClient(API_BASE, (url, init) => fetch(url, init), () => crypto.randomUUID());

// /hs: create a hider-seeker match (its creator joins it as the first hider),
// or join, leave or open one from the table.

// Milestone 52: the same block as the puzzle-dungeon lobby's match cards
// (LobbyPage.tsx cardStyle).
const MATCH_CARD_STYLE: React.CSSProperties = {
  border: "1px solid #444",
  borderRadius: "4px",
  padding: "0.75rem",
  marginBottom: "0.5rem",
};
export default function HiderSeekerLobbyPage() {
  const [matches, setMatches] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intranets, setIntranets] = useState<{ name: string }[]>([]);
  const [selectedIntranet, setSelectedIntranet] = useState<string>("RANDOM");
  const navigate = useNavigate();
  const { account } = useAuth();

  const loadMatches = useCallback(async (accountName: string) => {
    const response = await client.listMatches(accountName);
    if (response.status === 200) {
      setMatches(response.body.matches);
    } else {
      setError(`Could not load matches (${response.status})`);
    }
  }, []);

  useEffect(() => {
    if (account) {
      loadMatches(account);
    }
  }, [account, loadMatches]);

  // Load intranets for the dropdown
  useEffect(() => {
    const fetchIntranets = async () => {
      try {
        const response = await client.listIntranets();
        if (response.status === 200) {
          setIntranets(response.body?.intranets ?? []);
        } else {
          // If fetch fails, we'll still show just "Random"
          setIntranets([]);
        }
      } catch (err) {
        // If fetch fails, we'll still show just "Random"
        setIntranets([]);
      }
    };
    
    fetchIntranets();
  }, []);

  const handleCreate = async () => {
    const seed = Math.floor(Math.random() * 1000000);
    const response = await client.createMatch(account!, seed, undefined, selectedIntranet);
    
    if (response.status === 201) {
      // A new match has no players: seat its creator as the first hider.
      // If the join is refused, the match's lobby still offers Join.
      await client.joinMatch(response.body.match_id, account!, response.body.revision);
      navigate(`/hs/${response.body.match_id}`);
    } else {
      setError(response.body?.message ?? `Create failed (${response.status})`);
    }
  };

  const handleJoin = async (matchId: string, accountName: string, revision: number) => {
    const response = await client.joinMatch(matchId, accountName, revision);
    if (response.status === 200) {
      setError(null);
      loadMatches(accountName);
    } else {
      setError(response.body?.message ?? `Join failed (${response.status})`);
    }
  };

  const handleLeave = async (matchId: string, accountName: string, revision: number) => {
    const response = await client.leaveMatch(matchId, accountName, revision);
    if (response.status === 200) {
      setError(null);
      loadMatches(accountName);
    } else {
      setError(response.body?.message ?? `Leave failed (${response.status})`);
    }
  };

  // Helper to format intranet name for display
  const formatIntranetName = (intranet: string | null | undefined) => {
    if (!intranet || intranet === "RANDOM") {
      return "Random";
    }
    return formatEnumName(intranet);
  };

  return (
    <div style={{ padding: 16 }}>
      
      <p><Link to="/">Main Menu</Link></p>
      
      <div>
        <h3>Create a new match</h3>
        
        <label htmlFor="create-intranet">Intranet:</label>{" "}
        <select id="create-intranet" value={selectedIntranet} onChange={(e) => setSelectedIntranet(e.target.value)}>
          <option value="RANDOM">Random</option>
          {intranets?.map((intranet) => (
            <option key={intranet.name} value={intranet.name}>
              {formatEnumName(intranet.name)}
            </option>
          ))}
        </select>
        <button onClick={handleCreate}>Create</button>
      </div>
      
      <div>
        <h3>Matches</h3>
        {matches === null ? (
          <p>Loading matches...</p>
        ) : matches.length === 0 ? (
          <p>No matches yet.</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Match</th>
              </tr>
            </thead>
            <tbody>
              {matches.map((row) => (
                // One tall entry per match, so the table fits a phone's width.
                // Milestone 52: each entry is a bordered block, like the
                // puzzle-dungeon lobby's match cards.
                <tr key={row.match_id}>
                  <td>
                    <div data-testid="match-card" style={MATCH_CARD_STYLE}>
                    <div><Link to={`/hs/${row.match_id}`}>{row.match_id}</Link></div>
                    <div>Host: <span>{row.host}</span></div>
                    <div>Phase: <span>{row.phase}</span></div>
                    <div>Players: <span>{row.players}</span></div>
                    <div>Intranet: <span>{formatIntranetName(row.intranet)}</span></div>
                    {row.joined ? (
                      <div><button onClick={() => handleLeave(row.match_id, account!, row.revision)}>Leave</button></div>
                    ) : !row.joined && row.open_slots > 0 ? (
                      <div><button onClick={() => handleJoin(row.match_id, account!, row.revision)}>Join</button></div>
                    ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      
      {error && <p style={{ color: "red" }}>{error}</p>}
    </div>
  );
}
