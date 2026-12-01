import { BrowserRouter, Route, Routes } from "react-router-dom";
import Layout from "./components/layout/Layout";
import ExperimentPage from "./pages/Experiment/ExperimentPage";
import EavesdroppingPage from "./pages/Eavesdropping/EavesdroppingPage";
import HowItWorksPage from "./pages/HowItWorks/HowItWorksPage";
import { RunProvider } from "./state/RunContext";

export default function App() {
  return (
    <RunProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<ExperimentPage />} />
            <Route path="/eavesdropping" element={<EavesdroppingPage />} />
            <Route path="/how-it-works" element={<HowItWorksPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </RunProvider>
  );
}
