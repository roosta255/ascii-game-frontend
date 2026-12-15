import { Routes, Route } from "react-router-dom";
import { HsMatchProvider } from "../../hiderSeeker/HsMatchContext";
import { HubPage } from "./HubPage";
import { HsLayout } from "./HsLayout";
import { RackPage } from "./RackPage";
import { ServerPage } from "./ServerPage";
import { ServerActionsPage } from "./ServerActionsPage";
import { GoalsPage } from "./GoalsPage";
import { GoalPage } from "./GoalPage";
import { PlayerPage } from "./PlayerPage";
import { TeamPage } from "./TeamPage";
import { JsonPage } from "./JsonPage";
import { ModifiersPage } from "./ModifiersPage";
import { IntranetPage } from "./IntranetPage";

export function HsMatchRoutes() {
  return (
    <Routes>
      <Route element={<HsLayout />}>
        <Route index element={<HubPage />} />
        <Route path="rack" element={<RackPage />} />
        <Route path="servers/:serverId" element={<ServerPage />} />
        <Route path="servers/:serverId/actions" element={<ServerActionsPage />} />
        <Route path="goals" element={<GoalsPage />} />
        <Route path="goals/:goalId" element={<GoalPage />} />
        <Route path="player" element={<PlayerPage />} />
        <Route path="team" element={<TeamPage />} />
        <Route path="json" element={<JsonPage />} />
        <Route path="modifiers" element={<ModifiersPage />} />
        <Route path="intranet" element={<IntranetPage />} />

        <Route path="*" element={<p>No such page.</p>} />
      </Route>
    </Routes>
  );
}