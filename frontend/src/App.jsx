import { useState } from "react";
import Dashboard from "./pages/Dashboard";
import Predict from "./pages/Predict";
import "./index.css";

export default function App() {
  const [page, setPage] = useState("dashboard");

  return (
    <div className="app">
      <nav className="navbar">
        <div className="nav-brand">
          <span className="nav-logo">◈</span>
          <span className="nav-title">SupportIQ</span>
          <span className="nav-sub">Cost Intelligence Platform</span>
        </div>
        <div className="nav-links">
          <button
            className={`nav-btn ${page === "dashboard" ? "active" : ""}`}
            onClick={() => setPage("dashboard")}
          >
            Dashboard
          </button>
          <button
            className={`nav-btn ${page === "predict" ? "active" : ""}`}
            onClick={() => setPage("predict")}
          >
            ML Predictor
          </button>
        </div>
        <div className="nav-badge">LIVE · 2M tickets</div>
      </nav>

      <main className="main-content">
        {page === "dashboard" ? <Dashboard /> : <Predict />}
      </main>
    </div>
  );
}
