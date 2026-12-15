import { apiRequestInit, isApiUrl } from "./apiFetch";

describe("57c: API requests carry the session cookie", () => {
  const BASE = "https://game-backend-prod.callawayservice.com";

  it("only game API URLs are changed; telemetry and assets are not", () => {
    expect(isApiUrl(`${BASE}/api/v1/matches`, BASE)).toBe(true);
    expect(isApiUrl(`${BASE}/api/telemetry`, BASE)).toBe(false);
    expect(isApiUrl("/icons.json", BASE)).toBe(false);
    expect(isApiUrl("/api/v1/matches", "")).toBe(true);
    const init = { method: "GET" };
    expect(apiRequestInit("/icons.json", init, BASE, "bob")).toBe(init);
  });

  it("adds credentials: include, keeping the request's own fields", () => {
    const init = apiRequestInit(`${BASE}/api/v1/matches`, { method: "POST", body: "{}" }, BASE, null)!;
    expect(init.credentials).toBe("include");
    expect(init.method).toBe("POST");
    expect(init.body).toBe("{}");
    expect(new Headers(init.headers).has("X-Dev-Account")).toBe(false);
  });

  it("development builds send the typed account as X-Dev-Account", () => {
    const init = apiRequestInit(`${BASE}/api/v1/matches`, { headers: { "Content-Type": "application/json" } }, BASE, "bob")!;
    const headers = new Headers(init.headers);
    expect(headers.get("X-Dev-Account")).toBe("bob");
    expect(headers.get("Content-Type")).toBe("application/json");
  });
});
