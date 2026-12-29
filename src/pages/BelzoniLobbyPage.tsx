import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { MainMenuNav } from "../MainMenuNav";
import { createBzClient, type BzMatchRow } from "../belzoni/bzApi";
import { useAuth } from "../AuthContext";
import { CARD_STYLE } from "../hiderSeeker/cards";
import { formatEnumName } from "../functions/formatEnumName";

const client = createBzClient(API_BASE, (url, init) => fetch(url, init));

// /bz (milestone 54): the Belzoni match table. First the matches the player
// is in (Open, Leave), then the lobbies they may join (Join). Closed matches
// are never listed. Each match is one boxed entry, like the /hs match list.
export default function BelzoniLobbyPage() {
  const [matches, setMatches] = useState<BzMatchRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Milestone 6g: the biomes from the ruleset; the first is chosen by default.
  const [biomes, setBiomes] = useState<{ name: string; title: string; is_public?: boolean }[]>([]);
  const [biome, setBiome] = useState<string>("");
  const navigate = useNavigate();
  const { account, showTestContent } = useAuth();

  const loadMatches = useCallback(async () => {
    const response = await client.listMatches(account!);
    if (response.status === 200) {
      setMatches(response.body.matches);
    } else {
      setError(`Could not load matches (${response.status})`);
    }
  }, [account]);

  useEffect(() => {
    if (account) loadMatches();
  }, [account, loadMatches]);

  useEffect(() => {
    client.getRuleset(showTestContent).then((response) => {
      const list = response.status === 200 ? response.body?.biomes ?? [] : [];
      setBiomes(list);
      if (list.length > 0) setBiome((current) => current || list[0].name);
    }).catch(() => setBiomes([]));
  }, [showTestContent]);

  const afterMove = (response: { status: number; body: any }, what: string) => {
    if (response.status === 200) {
      setError(null);
      loadMatches();
    } else {
      setError(response.body?.message ?? `${what} failed (${response.status})`);
      if (response.status === 409) {
        loadMatches();
      }
    }
  };

  const handleCreate = async () => {
    const response = await client.createMatch(account!, biome || undefined);
    if (response.status === 201) {
      navigate(`/bz/${response.body.match_id}`);
    } else {
      setError(response.body?.message ?? `Create failed (${response.status})`);
    }
  };

  const yours = (matches ?? []).filter((row) => row.seated);
  const joinable = (matches ?? []).filter((row) => !row.seated && row.phase === "LOBBY" && row.open_slots > 0);

  const table = (title: string, rows: BzMatchRow[], empty: string, mine: boolean) => (
    <div>
      <h3>{title}</h3>
      {rows.length === 0 ? (
        <p>{empty}</p>
      ) : (
        <table aria-label={title}>
          <thead>
            <tr>
              <th>Match</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.match_id}>
                <td>
                  <div data-testid="match-card" style={CARD_STYLE}>
                    <div>{row.match_id}</div>
                    <div>Host: <span>{row.host}</span></div>
                    <div>Phase: <span>{row.phase}</span></div>
                    <div>Players: <span>{row.players}</span></div>
                    {!mine && <div>Open seats: <span>{row.open_slots}</span></div>}
                    <div>
                      {mine ? (
                        <>
                          <button onClick={() => navigate(`/bz/${row.match_id}`)}>Open</button>{" "}
                          <button onClick={async () => afterMove(await client.leaveMatch(row.match_id, account!, row.revision), "Leave")}>
                            Leave
                          </button>
                        </>
                      ) : (
                        <button onClick={async () => afterMove(await client.joinMatch(row.match_id, account!, row.revision), "Join")}>
                          Join
                        </button>
                      )}
                    </div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <div style={{ padding: 16 }}>
      <div>
        <h3>Create a new match</h3>
        <label htmlFor="create-biome">Dig site:</label>{" "}
        <select id="create-biome" value={biome} onChange={(e) => setBiome(e.target.value)} disabled={biomes.length === 0}>
          {biomes.length === 0 && <option value="">Default</option>}
          {biomes.map((b) => (
            <option key={b.name} value={b.name}>{(b.title || formatEnumName(b.name)) + (b.is_public === false ? " (test)" : "")}</option>
          ))}
        </select>{" "}
        <button onClick={handleCreate}>Create</button>
      </div>
      {matches === null ? (
        <p>Loading matches...</p>
      ) : (
        <>
          {table("Your matches", yours, "You are in no matches.", true)}
          {table("Matches you can join", joinable, "No matches to join.", false)}
        </>
      )}
      {error && <p style={{ color: "red" }}>{error}</p>}
      <MainMenuNav />
    </div>
  );
}
