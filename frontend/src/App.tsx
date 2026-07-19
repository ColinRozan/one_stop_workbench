import { Routes, Route } from "react-router-dom";
import Nav from "./components/Nav";
import FeaturesPage from "./pages/FeaturesPage";
import BoardPage from "./pages/BoardPage";
import DocsPage from "./pages/DocsPage";
import ChatPage from "./pages/ChatPage";
import ArtifactViewerPage from "./pages/ArtifactViewerPage";

function App() {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column" }}>
      <Nav />
      <div style={{ flex: 1 }}>
        <Routes>
          <Route path="/" element={<FeaturesPage />} />
          <Route path="/board" element={<BoardPage />} />
          <Route path="/docs" element={<DocsPage />} />
          <Route path="/chat" element={<ChatPage />} />
          <Route path="/chat/:sessionId" element={<ChatPage />} />
          <Route path="/artifacts/:sessionId/:artifactName" element={<ArtifactViewerPage />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;
