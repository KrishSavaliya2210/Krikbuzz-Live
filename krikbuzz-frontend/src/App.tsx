import { Route, Routes } from "react-router-dom";
import AskPage from "./pages/AskPage";
import ChatPage from "./pages/ChatPage";
import LeaderboardPage from "./pages/LeaderboardPage";
import LivePage from "./pages/LivePage";
import MatchLayout from "./pages/MatchLayout";
import NotFoundPage from "./pages/NotFoundPage";
import PredictPage from "./pages/PredictPage";

// One page per job. The layout (header, navigation, live connection) stays while you move around.
export default function App() {
  return (
    <Routes>
      <Route element={<MatchLayout />}>
        <Route index element={<LivePage />} />
        <Route path="predict" element={<PredictPage />} />
        <Route path="leaderboard" element={<LeaderboardPage />} />
        <Route path="chat" element={<ChatPage />} />
        <Route path="ask" element={<AskPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
