import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext";

export default function GameMenuPage() {
  const { account } = useAuth();
  return (
    <div style={{ padding: "1rem" }}>
      <h1>Ian's Dungeon Server</h1>
      
      <ul>
        <li><Link to="/pd">Puzzle-Dungeon</Link></li>
        <li><Link to="/hs">Hider-Seeker</Link></li>
        <li><Link to="/bz">Belzoni</Link></li>
      </ul>
      {/* Milestone 57c: who is playing, and the account page. */}
      <p>Playing as {account} · <Link to="/account">Account</Link></p>
    </div>
  );
}