import { useState } from "react";
import { Outlet } from "react-router-dom";
import VisualiseDialog from "../../pages/Experiment/VisualiseDialog";
import { useRun } from "../../state/RunContext";

/** Header and footer as in the final mockup. "Visualise exchange" opens the last run's animation. */
export default function Layout() {
  const { results, attack } = useRun();
  const [visualiseOpen, setVisualiseOpen] = useState(false);
  const hasRun = results !== null && results.length > 0;

  return (
    <div className="layout">
      <header className="layout-header">
        <div className="layout-header-inner">
          <span className="brand">
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="4" y="10" width="16" height="11" rx="2" />
              <path d="M8 10V7a4 4 0 0 1 8 0v3" />
            </svg>
            QuantumShield <small>· ML-KEM vs X25519 test bench</small>
          </span>
          <button type="button" className="btn" disabled={!hasRun} onClick={() => setVisualiseOpen(true)}>
            Visualise exchange
          </button>
        </div>
      </header>
      <main className="layout-main">
        <Outlet />
      </main>
      <footer className="layout-footer">
        <div className="layout-footer-inner">
          <span>QuantumShield · a test bench comparing post-quantum ML-KEM with classical X25519</span>
          <span>Educational simulation · not a real-world security proof</span>
        </div>
      </footer>
      {hasRun && (
        <VisualiseDialog open={visualiseOpen} onClose={() => setVisualiseOpen(false)} results={results} attack={attack} />
      )}
    </div>
  );
}
