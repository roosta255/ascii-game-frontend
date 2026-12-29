// Milestone 57c: the backend's /api/auth endpoints (57a).

export type Me = { user_id: string; name: string; has_recovery_code: boolean; show_test_content?: boolean };
export type AuthReply = { status: number; body: any };
type FetchFn = (url: string, init?: RequestInit) => Promise<Response>;

export function createAuthClient(apiBase: string, fetchFn: FetchFn) {
  async function call(path: string, method: "GET" | "POST", body?: unknown): Promise<AuthReply> {
    try {
      const response = await fetchFn(`${apiBase}/api/auth/${path}`, {
        method,
        credentials: "include",
        headers: body === undefined ? undefined : { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) : null };
    } catch {
      return { status: 0, body: { message: "Could not reach the server" } };
    }
  }
  return {
    me: () => call("me", "GET"),
    createAnonymous: () => call("anonymous", "POST"),
    recoveryCode: () => call("recovery-code", "POST"),
    recover: (code: string) => call("recover", "POST", { code }),
    logout: () => call("logout", "POST"),
    setTestContent: (on: boolean) => call("test-content", "POST", { on }),
  };
}

export type AuthClient = ReturnType<typeof createAuthClient>;

export const authClient: AuthClient = createAuthClient(
  typeof API_BASE === "undefined" ? "" : API_BASE,
  (url, init) => fetch(url, init)
);
