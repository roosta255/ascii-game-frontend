import React from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./AuthContext";
import { ErrorBoundary } from "./ErrorBoundary";
import { useNavigate } from "react-router-dom";
import LoginPage from "./pages/LoginPage";
import AccountPage from "./pages/AccountPage";
import LobbyPage from "./pages/LobbyPage";
import MatchPage from "./pages/MatchPage";
import JoinMatchPage from "./pages/JoinMatchPage";
import HiderSeekerLobbyPage from "./pages/HiderSeekerLobbyPage";
import GameMenuPage from "./pages/GameMenuPage";
import BelzoniLobbyPage from "./pages/BelzoniLobbyPage";
import BelzoniMatchPage from "./pages/belzoni/BelzoniMatchPage";
import BelzoniRoomPage from "./pages/belzoni/BelzoniRoomPage";
import BelzoniExpeditionPage from "./pages/belzoni/BelzoniExpeditionPage";
import BelzoniGoalsPage from "./pages/belzoni/BelzoniGoalsPage";
import BelzoniModifiersPage from "./pages/belzoni/BelzoniModifiersPage";
import BelzoniPlayerPage from "./pages/belzoni/BelzoniPlayerPage";
import { HsMatchRoutes } from "./pages/hiderSeeker/HsRoutes";
import type { JSX } from "react";

function ProtectedRoute({ children }: { children: JSX.Element }) {
  const { account } = useAuth();
  return account ? children : <Navigate to="/login" />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPageWrapper />} />
      <Route path="/account" element={<ProtectedRoute><AccountPage /></ProtectedRoute>} />
      <Route path="/" element={<ProtectedRoute><ErrorBoundary><GameMenuPage /></ErrorBoundary></ProtectedRoute>} />
      <Route path="/pd" element={<ProtectedRoute><ErrorBoundary><LobbyPage /></ErrorBoundary></ProtectedRoute>} />
      <Route path="/match/:id" element={<ProtectedRoute><MatchPage /></ProtectedRoute>} />
      <Route path="/hs" element={<ProtectedRoute><ErrorBoundary><HiderSeekerLobbyPage /></ErrorBoundary></ProtectedRoute>} />
      <Route path="/hs/:matchId/*" element={<ProtectedRoute><ErrorBoundary><HsMatchRoutes /></ErrorBoundary></ProtectedRoute>} />
      <Route path="/bz" element={<ProtectedRoute><ErrorBoundary><BelzoniLobbyPage /></ErrorBoundary></ProtectedRoute>} />
      <Route path="/bz/:matchId" element={<ProtectedRoute><ErrorBoundary><BelzoniMatchPage /></ErrorBoundary></ProtectedRoute>} />
      <Route path="/bz/:matchId/rooms/:roomId" element={<ProtectedRoute><ErrorBoundary><BelzoniRoomPage /></ErrorBoundary></ProtectedRoute>} />
      <Route path="/bz/:matchId/expedition" element={<ProtectedRoute><ErrorBoundary><BelzoniExpeditionPage /></ErrorBoundary></ProtectedRoute>} />
      <Route path="/bz/:matchId/goals" element={<ProtectedRoute><ErrorBoundary><BelzoniGoalsPage /></ErrorBoundary></ProtectedRoute>} />
      <Route path="/bz/:matchId/modifiers" element={<ProtectedRoute><ErrorBoundary><BelzoniModifiersPage /></ErrorBoundary></ProtectedRoute>} />
      <Route path="/bz/:matchId/player" element={<ProtectedRoute><ErrorBoundary><BelzoniPlayerPage /></ErrorBoundary></ProtectedRoute>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

function LoginPageWrapper() {
  const { login, mode, client } = useAuth();
  const navigate = useNavigate();

  function handleLogin(account: string) {
    login(account);         // set auth state
    navigate("/");          // redirect to GameMenuPage
  }

  return <LoginPage onLogin={handleLogin} mode={mode} client={client} />;
}
