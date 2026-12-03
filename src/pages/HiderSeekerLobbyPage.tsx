import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { createHsClient } from "../hiderSeeker/hsApi";
import { useAuth } from "../AuthContext";

const client = createHsClient(API_BASE, (url, init) => fetch(url, init), () => crypto.randomUUID());

// /hs: create a hider-seeker match (its creator joins it as the first hider),
// or join, leave or open one from the table.
export default function HiderSeekerLobbyPage() {
  const [hiderCount, setHiderCount] = useState<number>(2);
  const [matches, setMatches] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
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

  const handleCreate = async () => {
    const seed = Math.floor(Math.random() * 1000000);
    const response = await client.createMatch(account!, hiderCount, seed);
    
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

  return (
    <div style={{ padding: 16 }}>
      
      <div>
        <h3>Create a new match</h3>
        <div>
          <label>
            Hiders: 
            <input
              type="number"
              min={1}
              max={4}
              value={hiderCount}
              onChange={(e) => setHiderCount(parseInt(e.target.value) || 1)}
            />
          </label>
        </div>
        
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
                <tr key={row.match_id}>
                  <td>
                    <div><Link to={`/hs/${row.match_id}`}>{row.match_id}</Link></div>
                    <div>Host: <span>{row.host}</span></div>
                    <div>Phase: <span>{row.phase}</span></div>
                    <div>Hiders: <span>{row.players}/{row.hider_count}</span></div>
                    {row.joined && row.phase === "LOBBY" ? (
                      <div><button onClick={() => handleLeave(row.match_id, account!, row.revision)}>Leave</button></div>
                    ) : !row.joined && row.open_slots > 0 ? (
                      <div><button onClick={() => handleJoin(row.match_id, account!, row.revision)}>Join</button></div>
                    ) : null}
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
