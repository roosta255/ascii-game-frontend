import { useState, useEffect, useCallback } from "react";
import { useNavigate, Link } from "react-router-dom";
import { createHsClient } from "../hiderSeeker/hsApi";
import { useAuth } from "../AuthContext";

const client = createHsClient(API_BASE, (url, init) => fetch(url, init), () => crypto.randomUUID());

// /hs: create a hider-seeker match, or join, leave or open one from the table.
export default function HiderSeekerLobbyPage() {
  const [hiderCount, setHiderCount] = useState<number>(2);
  const [matches, setMatches] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [presets, setPresets] = useState<any[] | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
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

  useEffect(() => {
    client.listModifierPresets().then((response) => {
      // Anything but a list of presets (an error, an older backend) means none to offer.
      const list = response.status === 200 ? response.body?.modifiers : null;
      setPresets(Array.isArray(list) ? list : []);
    });
  }, []);

  const togglePreset = (name: string) => {
    setPicked((current) => current.includes(name) ? current.filter((n) => n !== name) : [...current, name]);
  };

  const handleCreate = async () => {
    const seed = Math.floor(Math.random() * 1000000);
    // Picked presets go in catalog order.
    const modifiers = (presets ?? []).map((preset) => preset.name).filter((name) => picked.includes(name));
    const response = await client.createMatch(account!, hiderCount, seed, modifiers);
    
    if (response.status === 201) {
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
        
        <fieldset>
          <legend>Modifiers</legend>
          {presets === null ? (
            <p>Loading modifiers...</p>
          ) : presets.length === 0 ? (
            <p>No modifiers available.</p>
          ) : (
            presets.map((preset) => (
              <div key={preset.name}>
                <label>
                  <input
                    type="checkbox"
                    checked={picked.includes(preset.name)}
                    onChange={() => togglePreset(preset.name)}
                  />
                  {" "}{preset.title}
                </label>
                <div>{preset.trigger}</div>
                {preset.effects.map((text: string, index: number) => (
                  <div key={index}>{text}</div>
                ))}
              </div>
            ))
          )}
        </fieldset>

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
                <th>Host</th>
                <th>Phase</th>
                <th>Hiders</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {matches.map((row) => (
                <tr key={row.match_id}>
                  <td><Link to={`/hs/${row.match_id}`}>{row.match_id}</Link></td>
                  <td>{row.host}</td>
                  <td>{row.phase}</td>
                  <td>{row.players}/{row.hider_count}</td>
                  <td>
                    {row.joined && row.phase === "LOBBY" ? (
                      <button onClick={() => handleLeave(row.match_id, account!, row.revision)}>Leave</button>
                    ) : !row.joined && row.open_slots > 0 ? (
                      <button onClick={() => handleJoin(row.match_id, account!, row.revision)}>Join</button>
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