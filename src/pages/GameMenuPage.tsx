import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext";
import { saveTurnOptions } from "../belzoni/turnOptions";

export default function GameMenuPage() {
  const { account } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const tutorialInfo: Record<string, { route: string; pagePrefix: string }> = {
    "Puzzle-Dungeon": { route: "/api/tutorial", pagePrefix: "/match/" },
    "Hider-Seeker": { route: "/api/v1/tutorial", pagePrefix: "/hs/" },
    "Belzoni": { route: "/api/v1/belzoni/tutorial", pagePrefix: "/bz/" },
  };

  const startTutorial = async (game: string) => {
    setErrorMessage(null);
    setLoading(true);
    
    try {
      const response = await fetch(`${API_BASE}${tutorialInfo[game].route}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ account }),
      });

      if (response.status === 201) {
        const data = await response.json();
        const matchId = data.match_id;
        
        // Save turn options only for Belzoni tutorial
        if (game === "Belzoni" && account !== null) {
          try {
            saveTurnOptions(matchId, account, { auto: true, veto: false, skipAllIdle: true, skipAnyIdle: false });
          } catch {
            // The options are a convenience: without localStorage the match still opens.
          }
        }
        
        navigate(`${tutorialInfo[game].pagePrefix}${matchId}`);
      } else {
        let message = "Tutorial failed";
        if (response.status) {
          try {
            const errorData = await response.json();
            message = errorData.message || `Tutorial failed (${response.status})`;
          } catch {
            message = `Tutorial failed (${response.status})`;
          }
        }
        setErrorMessage(message);
      }
    } catch (error) {
      setErrorMessage("Tutorial failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: "1rem" }}>
      <h1>Ian's Dungeon Server</h1>
      
      <ul>
        <li style={{ marginBottom: "1.5rem" }}><Link to="/pd">Puzzle-Dungeon</Link> <button 
          disabled={loading}
          onClick={() => startTutorial("Puzzle-Dungeon")}
          aria-label="Puzzle-Dungeon tutorial"
        >
          Tutorial
        </button></li>
        <li style={{ marginBottom: "1.5rem" }}><Link to="/hs">Hider-Seeker</Link> <button 
          disabled={loading}
          onClick={() => startTutorial("Hider-Seeker")}
          aria-label="Hider-Seeker tutorial"
        >
          Tutorial
        </button></li>
        <li style={{ marginBottom: "1.5rem" }}><Link to="/bz">Belzoni</Link> <button 
          disabled={loading}
          onClick={() => startTutorial("Belzoni")}
          aria-label="Belzoni tutorial"
        >
          Tutorial
        </button></li>
      </ul>
      {errorMessage && <p style={{ color: "red" }}>{errorMessage}</p>}
      {/* Milestone 57c: who is playing, and the account page. */}
      <p>Playing as {account} · <Link to="/account">Account</Link></p>
    </div>
  );
}