/**
 * Client for the hider-seeker move API.
 * Every call resolves to the status, the parsed JSON body (null when there is none, for example a 304)
 * and the ETag header.
 */

export type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export interface HsResponse {
  status: number;
  body: any;
  etag: string | null;
}

export type PlayMode = "PLAY";

export interface HsClient {
  createMatch(account: string, seed: number, modifiers?: string[], intranet?: string): Promise<HsResponse>;
  getMatch(matchId: string): Promise<HsResponse>;
  joinMatch(matchId: string, account: string, expectedRevision: number): Promise<HsResponse>;
  startMatch(matchId: string, account: string, expectedRevision: number): Promise<HsResponse>;
  getHiderView(matchId: string, account: string, etag: string | null): Promise<HsResponse>;
  getPublicView(matchId: string, etag: string | null): Promise<HsResponse>;
  submitMove(matchId: string, account: string, expectedRevision: number, playMode: PlayMode, intent: object): Promise<HsResponse>;
  passTicks(matchId: string, account: string, expectedRevision: number, ticks: number): Promise<HsResponse>;
  listMatches(account: string): Promise<HsResponse>;
  leaveMatch(matchId: string, account: string, expectedRevision: number): Promise<HsResponse>;
  autoTick(matchId: string, account: string): Promise<HsResponse>;
  listModifierPresets(): Promise<HsResponse>;
  listIntranets(includeTest?: boolean): Promise<HsResponse>; // Added for FE-493
  setMatchIntranet(matchId: string, account: string, expectedRevision: number, intranet: string): Promise<HsResponse>; // Added for FE-493
}

export interface MatchRow {
  match_id: string;
  host: string;
  phase: string;
  revision: number;
  hider_count: number;
  players: number;
  open_slots: number;
  joined: boolean;
}

// Reads a fetch Response into an HsResponse.
async function toHsResponse(response: Response): Promise<HsResponse> {
  const text = await response.text();
  return {
    status: response.status,
    body: text === "" ? null : JSON.parse(text),
    etag: response.headers.get("ETag") ?? null,
  };
}

/**
 * apiBase is the API_BASE global; newKey makes one idempotency key per request
 */
export function createHsClient(apiBase: string, fetchFn: FetchFn, newKey: () => string): HsClient {
  const client: HsClient = {
    async createMatch(account, seed, modifiers, intranet) {
      const url = `${apiBase}/api/v1/matches`;
      // Modifier preset names are sent only when some are picked.
      let payload: Record<string, unknown> = { account, seed };
      
      if (modifiers && modifiers.length > 0) {
        payload = { ...payload, modifiers };
      }
      
      // The intranet is sent only for a chosen template; Random leaves the body as before (FE-501).
      if (intranet && intranet !== "RANDOM") {
        payload = { ...payload, intranet };
      }
      
      const init: RequestInit = {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      };
      return toHsResponse(await fetchFn(url, init));
    },

    async getMatch(matchId) {
      const url = `${apiBase}/api/v1/matches/${encodeURIComponent(matchId)}`;
      return toHsResponse(await fetchFn(url));
    },

    async joinMatch(matchId, account, expectedRevision) {
      const url = `${apiBase}/api/v1/matches/${encodeURIComponent(matchId)}/join`;
      const idempotencyKey = newKey();
      const payload = { account, expected_revision: expectedRevision, idempotency_key: idempotencyKey };
      const init: RequestInit = {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      };
      return toHsResponse(await fetchFn(url, init));
    },

    async startMatch(matchId, account, expectedRevision) {
      const url = `${apiBase}/api/v1/matches/${encodeURIComponent(matchId)}/start`;
      const idempotencyKey = newKey();
      const payload = { account, expected_revision: expectedRevision, idempotency_key: idempotencyKey };
      const init: RequestInit = {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      };
      return toHsResponse(await fetchFn(url, init));
    },

    async getHiderView(matchId, account, etag) {
      const url = `${apiBase}/api/v1/matches/${encodeURIComponent(matchId)}/views/hider/latest?account=${encodeURIComponent(account)}`;
      const init: RequestInit = {};
      if (etag !== null) {
        init.headers = { "If-None-Match": etag };
      }
      return toHsResponse(await fetchFn(url, init));
    },

    async getPublicView(matchId, etag) {
      const url = `${apiBase}/api/v1/matches/${encodeURIComponent(matchId)}/views/public/latest`;
      const init: RequestInit = {};
      if (etag !== null) {
        init.headers = { "If-None-Match": etag };
      }
      return toHsResponse(await fetchFn(url, init));
    },

    async submitMove(matchId, account, expectedRevision, playMode, intent) {
      const url = `${apiBase}/api/v1/matches/${encodeURIComponent(matchId)}/intents`;
      const idempotencyKey = newKey();
      const payload = { 
        account, 
        expected_revision: expectedRevision, 
        idempotency_key: idempotencyKey,
        play_mode: playMode,
        intent
      };
      const init: RequestInit = {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      };
      return toHsResponse(await fetchFn(url, init));
    },

    async passTicks(matchId, account, expectedRevision, ticks) {
      const url = `${apiBase}/api/v1/matches/${encodeURIComponent(matchId)}/intents`;
      const idempotencyKey = newKey();
      const payload = { 
        account, 
        expected_revision: expectedRevision, 
        idempotency_key: idempotencyKey,
        play_mode: "PASS",
        intent: { type: "PASS" },
        ticks
      };
      const init: RequestInit = {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      };
      return toHsResponse(await fetchFn(url, init));
    },

    async listMatches(account: string) {
      const url = `${apiBase}/api/v1/matches?account=${encodeURIComponent(account)}`;
      return toHsResponse(await fetchFn(url));
    },

    async leaveMatch(matchId: string, account: string, expectedRevision: number) {
      const url = `${apiBase}/api/v1/matches/${encodeURIComponent(matchId)}/leave`;
      const idempotencyKey = newKey();
      const payload = { account, expected_revision: expectedRevision, idempotency_key: idempotencyKey };
      const init: RequestInit = {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      };
      return toHsResponse(await fetchFn(url, init));
    },

    // Asks the server to advance 1 tick; it only does so when no hider acted
    // in the last 10 seconds (body.advanced says which).
    async autoTick(matchId: string, account: string) {
      const url = `${apiBase}/api/v1/matches/${encodeURIComponent(matchId)}/auto-tick`;
      const init: RequestInit = {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ account })
      };
      return toHsResponse(await fetchFn(url, init));
    },

    // The modifier preset catalog: { modifiers: [{ name, title, trigger, effects }], max_modifiers }.
    async listModifierPresets() {
      return toHsResponse(await fetchFn(`${apiBase}/api/v1/modifiers`));
    },

    // Fetch the intranet catalog: { intranets: [{ name }] }
    async listIntranets(includeTest?: boolean) {
      const url = includeTest ? `${apiBase}/api/v1/intranets?include_test=true` : `${apiBase}/api/v1/intranets`;
      return toHsResponse(await fetchFn(url));
    },

    // Set the match's intranet
    async setMatchIntranet(matchId: string, account: string, expectedRevision: number, intranet: string) {
      const url = `${apiBase}/api/v1/matches/${encodeURIComponent(matchId)}/intranet`;
      const idempotencyKey = newKey();
      const payload = { account, expected_revision: expectedRevision, idempotency_key: idempotencyKey, intranet };
      const init: RequestInit = {
        method: 'POST',
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      };
      return toHsResponse(await fetchFn(url, init));
    }
  };

  return client;
}

export interface MatchRow {
  match_id: string;
  host: string;
  phase: string;
  revision: number;
  hider_count: number;
  players: number;
  open_slots: number;
  joined: boolean;
}

/**
 * Returns true only when response.status === 409 and response.body?.error === "STALE_REVISION" 
 * and response.body?.revision is a number.
 */
export function isStaleRevision(response: HsResponse): boolean {
  return response.status === 409 && 
         response.body?.error === "STALE_REVISION" && 
         typeof response.body?.revision === "number";
}