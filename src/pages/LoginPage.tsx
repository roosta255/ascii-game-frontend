// LoginPage.tsx
import { useState } from "react";
import { initAudioOnce, resumeAudio } from "../audio";
import type { AuthClient } from "../authApi";
import type { AuthMode } from "../AuthContext";

// Milestone 57c: in session mode there is no sign-up: Play makes an account
// with a generated name, and a saved recovery code brings one back. In dev
// mode the typed name is the account (sent as X-Dev-Account).
export default function LoginPage({
  onLogin,
  mode = "dev",
  client,
}: {
  onLogin: (account: string) => void;
  mode?: AuthMode;
  client?: AuthClient;
}) {
  const [account, setAccount] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);

  function unlockAudio() {
    // 🔓 unlock audio on a real user gesture
    initAudioOnce();
    resumeAudio();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!account.trim()) return;
    unlockAudio();
    onLogin(account.trim());
  }

  async function play() {
    unlockAudio();
    const reply = await client!.createAnonymous();
    if (reply.status === 201) onLogin(reply.body.name);
    else setError(reply.body?.message ?? `Could not start (${reply.status})`);
  }

  async function recover(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    unlockAudio();
    const reply = await client!.recover(code.trim());
    if (reply.status === 200) onLogin(reply.body.name);
    else setError(reply.body?.message ?? `Could not recover (${reply.status})`);
  }

  if (mode === "dev") {
    return (
      <form onSubmit={submit}>
        <p>Development: you act as the account you type.</p>
        <label>
          Username:
          <input value={account} onChange={e => setAccount(e.target.value)} />
        </label>
        <button type="submit">Log In</button>
      </form>
    );
  }

  return (
    <div style={{ padding: "1rem" }}>
      <h1>Ian's Dungeon Server</h1>
      <p>No sign-up needed: press Play and you get a player name.</p>
      <button onClick={play}>Play</button>
      <form onSubmit={recover} style={{ marginTop: "1rem" }}>
        <label>
          Recovery code:
          <input value={code} onChange={e => setCode(e.target.value)} />
        </label>
        <button type="submit">Recover</button>
      </form>
      {error && <p style={{ color: "red" }}>{error}</p>}
    </div>
  );
}
