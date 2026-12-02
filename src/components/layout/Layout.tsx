import { NavLink, Outlet } from "react-router-dom";

export default function Layout() {
  return (
    <div className="layout">
      <header className="layout-header">
        <span className="brand">QuantumShield</span>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Experiment
          </NavLink>
          <NavLink to="/eavesdropping">Eavesdropping</NavLink>
          <NavLink to="/how-it-works">How it works</NavLink>
        </nav>
      </header>
      <main className="layout-main">
        <Outlet />
      </main>
      <footer className="layout-footer">
        QuantumShield · Educational simulation. It shows how the methods work
        and compare; it does not prove real-world security.
      </footer>
    </div>
  );
}
