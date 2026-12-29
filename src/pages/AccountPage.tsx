import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";

// Milestone 57c: the signed-in account: save a recovery code, log out.
export default function AccountPage() {
  const { account, logout, mode, client, showTestContent, setShowTestContent } = useAuth();
  const navigate = useNavigate();
  const [hasCode, setHasCode] = useState<boolean | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (mode !== "session") return;
    client.me().then((reply) => {
      if (reply.status === 200) setHasCode(reply.body.has_recovery_code);
    });
  }, [mode, client]);

  async function makeCode() {
    const reply = await client.recoveryCode();
    if (reply.status === 200) {
      setCode(reply.body.code);
      setHasCode(true);
      setError(null);
    } else {
      setError(reply.body?.message ?? `Could not make a code (${reply.status})`);
    }
  }

  async function signOut() {
    if (mode === "session" && !hasCode &&
        !window.confirm("You have no recovery code: logging out loses this account for good. Log out anyway?")) {
      return;
    }
    await logout();
    navigate("/login");
  }

  async function toggleTestContent() {
    const reply = await setShowTestContent(!showTestContent);
    if (reply.status === 200) {
      setError(null);
    } else {
      setError(reply.body?.message ?? `Could not update test content setting (${reply.status})`);
    }
  }

  return (
    <div style={{ padding: "1rem" }}>
      <p>Signed in as {account}</p>
      {mode === "dev" ? (
        <p>Development account: requests act as it through X-Dev-Account.</p>
      ) : (
        <>
          <p>
            {hasCode
              ? "This account has a recovery code. Making a new one replaces it."
              : "Save a recovery code: it is the only way back into this account from another browser or after clearing site data."}
          </p>
          <button onClick={makeCode}>Save a recovery code</button>
          {code && (
            <p>
              Your recovery code: <strong data-testid="recovery-code">{code}</strong>. Write it down now; it is shown once.
            </p>
          )}
          <div style={{ marginTop: "1rem" }}>
            <label>
              <input
                type="checkbox"
                checked={showTestContent}
                onChange={toggleTestContent}
              />
              {" "}
              Show test content
            </label>
            <p style={{ fontSize: "0.85em", color: "#666" }}>
              Unfinished levels, dig sites and intranets appear when you create a match.
            </p>
          </div>
        </>
      )}
      {error && <p style={{ color: "red" }}>{error}</p>}
      <p>
        <button onClick={signOut}>Log out</button>
      </p>
      <p>
        <Link to="/">Main Menu</Link>
      </p>
    </div>
  );
}
