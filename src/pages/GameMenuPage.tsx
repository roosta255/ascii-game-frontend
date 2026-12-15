import React from "react";
import { Link } from "react-router-dom";

export default function GameMenuPage() {
  return (
    <div style={{ padding: "1rem" }}>
      <h1>Ian's Dungeon Server</h1>
      
      <ul>
        <li><Link to="/pd">Puzzle-Dungeon</Link></li>
        <li><Link to="/hs">Hider-Seeker</Link></li>
        <li><Link to="/bz">Belzoni</Link></li>
      </ul>
    </div>
  );
}