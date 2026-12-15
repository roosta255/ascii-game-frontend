// AuthContext.tsx
import { createContext, useContext, useEffect, useState } from "react";
import { authClient, type AuthClient } from "./authApi";

// Milestone 57c: "session" (production builds): the account is the server
// session's (/api/auth/me); a new player presses Play for a generated name.
// "dev" (development builds): the typed name is the account, sent as
// X-Dev-Account, so several players can be tested from one browser.
export type AuthMode = "dev" | "session";
export const AUTH_MODE: AuthMode = import.meta.env.DEV ? "dev" : "session";

type AuthValue = {
  account: string | null;
  login: (a: string) => void;
  logout: () => Promise<void>;
  mode: AuthMode;
  client: AuthClient;
};

const AuthContext = createContext<AuthValue>({
  account: null,
  login: () => {},
  logout: async () => {},
  mode: AUTH_MODE,
  client: authClient,
});

// The account saved by the last login, or null. Read before the first render,
// so a page loaded directly is not sent to /login while the account loads.
export function savedAccount(storage: Pick<Storage, "getItem">): string | null {
  return storage.getItem("currentAccount") || null;
}

export function AuthProvider({
  children,
  mode = AUTH_MODE,
  client = authClient,
}: {
  children: React.ReactNode;
  mode?: AuthMode;
  client?: AuthClient;
}) {
  const [account, setAccount] = useState<string | null>(() => savedAccount(localStorage));

  function login(account: string) {
    setAccount(account);
    localStorage.setItem("currentAccount", account);
  }

  function forget() {
    setAccount(null);
    localStorage.removeItem("currentAccount");
  }

  // In session mode the server decides who this is; the saved name only
  // avoids a flash of the login page while it answers.
  useEffect(() => {
    if (mode !== "session") return;
    client.me().then((reply) => {
      if (reply.status === 200) login(reply.body.name);
      else if (reply.status === 401) forget();
    });
  }, [mode, client]);

  async function logout() {
    if (mode === "session") await client.logout();
    forget();
  }

  return (
    <AuthContext.Provider value={{ account, login, logout, mode, client }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
