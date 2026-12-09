import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import './index.css';
import './App.css';
import { AuthProvider } from "./AuthContext";
import { bootstrapAudio } from "./audio/audioBootstrap";
import { installTelemetry } from "./telemetry";

// Client error beacons to the backend (browser_errors_total). See src/telemetry.ts.
installTelemetry();

document.addEventListener("pointerdown", () => {
  bootstrapAudio();
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter basename="/ascii-game-frontend">
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
