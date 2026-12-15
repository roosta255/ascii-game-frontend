import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";

import App from "./App";
import './index.css';
import './App.css';
import { AuthProvider, AUTH_MODE, savedAccount } from "./AuthContext";
import { installApiFetch } from "./apiFetch";
import { bootstrapAudio } from "./audio/audioBootstrap";
import { installTelemetry } from "./telemetry";

// Client error beacons to the backend (browser_errors_total). See src/telemetry.ts.
installTelemetry();

// Milestone 57c: API requests carry the session cookie; development builds
// also send the typed account as X-Dev-Account.
installApiFetch(API_BASE, () => (AUTH_MODE === "dev" ? savedAccount(localStorage) : null));

document.addEventListener("pointerdown", () => {
  bootstrapAudio();
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
);
