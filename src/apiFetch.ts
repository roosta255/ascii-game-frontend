// Milestone 57c: every request to the game API carries the session cookie
// (credentials: "include"). In development builds it also names the typed
// account in X-Dev-Account, the backend's development-only way to act as
// any account (so several players can be tested from one browser).

// Whether url is a game API request (telemetry beacons are left alone).
export function isApiUrl(url: string, apiBase: string): boolean {
  return url.startsWith(`${apiBase}/api/`) && !url.startsWith(`${apiBase}/api/telemetry`);
}

// The init to send for url: credentials included, plus X-Dev-Account when
// devAccount is set. Other URLs keep their init unchanged.
export function apiRequestInit(
  url: string,
  init: RequestInit | undefined,
  apiBase: string,
  devAccount: string | null
): RequestInit | undefined {
  if (!isApiUrl(url, apiBase)) return init;
  const next: RequestInit = { ...init, credentials: "include" };
  if (devAccount) {
    const headers = new Headers(init?.headers);
    headers.set("X-Dev-Account", devAccount);
    next.headers = headers;
  }
  return next;
}

// Wraps window.fetch so every call site gets apiRequestInit.
export function installApiFetch(apiBase: string, devAccount: () => string | null): void {
  const original = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    return original(input, apiRequestInit(url, init, apiBase, devAccount()));
  };
}
