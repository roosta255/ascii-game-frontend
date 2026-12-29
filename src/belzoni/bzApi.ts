// Milestone 54: the Belzoni API client (backend /api/v1/belzoni).

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export interface BzResponse {
  status: number;
  body: any;
}

// One row of GET /api/v1/belzoni/matches?account=<a>. Closed matches are not listed.
export interface BzMatchRow {
  match_id: string;
  host: string;
  phase: "LOBBY" | "ACTIVE" | "COMPLETE";
  players: number;
  open_slots: number;   // free seats a join could take; 0 once started
  revision: number;
  turn: number;
  seated: boolean;      // the account has a seat in it
}

export interface BzClient {
  listMatches(account: string): Promise<BzResponse>;
  createMatch(account: string, biome?: string): Promise<BzResponse>;
  joinMatch(matchId: string, account: string, expectedRevision: number): Promise<BzResponse>;
  leaveMatch(matchId: string, account: string, expectedRevision: number): Promise<BzResponse>;
  startMatch(matchId: string, account: string, expectedRevision: number): Promise<BzResponse>;
  getMatch(matchId: string, account: string): Promise<BzResponse>;
  getRuleset(includeTest?: boolean): Promise<BzResponse>;
  submitCommand(matchId: string, account: string, command: Record<string, unknown>, expectedRevision: number): Promise<BzResponse>;
  autoTurn(matchId: string, account: string, options: { auto: boolean; veto: boolean; skipAllIdle?: boolean; skipAnyIdle?: boolean }): Promise<BzResponse>;
}

async function toBzResponse(response: Response): Promise<BzResponse> {
  let body: any = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }
  return { status: response.status, body };
}

export function createBzClient(apiBase: string, fetchFn: FetchFn): BzClient {
  const base = `${apiBase}/api/v1/belzoni/matches`;
  const post = async (url: string, payload: Record<string, unknown>) =>
    toBzResponse(await fetchFn(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }));
  const lobbyMove = (move: string) => (matchId: string, account: string, expectedRevision: number) =>
    post(`${base}/${encodeURIComponent(matchId)}/${move}`, { account, expected_revision: expectedRevision });
  return {
    async listMatches(account) {
      return toBzResponse(await fetchFn(`${base}?account=${encodeURIComponent(account)}`));
    },
    // Milestone 6g: the biome is sent only when one is chosen.
    createMatch(account, biome) {
      return post(base, biome ? { account, biome } : { account });
    },
    joinMatch: lobbyMove("join"),
    leaveMatch: lobbyMove("leave"),
    startMatch: lobbyMove("start"),
    async getMatch(matchId, account) {
      return toBzResponse(await fetchFn(`${base}/${encodeURIComponent(matchId)}?account=${encodeURIComponent(account)}`));
    },
    // Milestone 6d: titles and costs of work orders, object kinds and traits.
    async getRuleset(includeTest?: boolean) {
      const url = includeTest ? `${apiBase}/api/v1/belzoni/ruleset?include_test=true` : `${apiBase}/api/v1/belzoni/ruleset`;
      return toBzResponse(await fetchFn(url));
    },
    // Milestone 9d: one player command (POST .../commands), e.g. start_event.
    submitCommand(matchId, account, command, expectedRevision) {
      return post(`${base}/${encodeURIComponent(matchId)}/commands`,
        { account, expected_revision: expectedRevision, command });
    },
    // Milestone 10b: report the Player page options (POST .../auto-turn).
    autoTurn(matchId, account, options) {
      return post(`${base}/${encodeURIComponent(matchId)}/auto-turn`, { 
        account, 
        auto: options.auto, 
        veto: options.veto,
        skip_all_idle: options.skipAllIdle,
        skip_any_idle: options.skipAnyIdle
      });
    },
  };
}
