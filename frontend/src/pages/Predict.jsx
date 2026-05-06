import { useState } from "react";
import { usePrediction } from "../hooks/useApi";

const CATEGORIES = ["Network", "Hardware", "Software", "Security", "Access"];
const PRIORITIES  = ["Critical", "High", "Medium", "Low"];
const CLIENTS     = ["Small", "Medium", "Enterprise"];

const DEFAULT_FORM = {
  issue_category:   "Software",
  priority:         "High",
  client_type:      "Enterprise",
  resolution_hours: 8,
  cost_per_hour:    70,
  month:            6,
};

// ── Risk bar ──────────────────────────────────────────────────
function RiskBar({ probability }) {
  const pct = Math.round(probability * 100);
  const color =
    pct > 60 ? "#f05454" :
    pct > 30 ? "#f5a623" :
               "#2dd4a0";
  return (
    <div className="risk-bar-wrap">
      <div className="risk-label">Escalation probability — {pct}%</div>
      <div className="risk-bar-bg">
        <div
          className="risk-bar-fill"
          style={{ width: pct + "%", background: color }}
        />
      </div>
    </div>
  );
}

// ── Result display ────────────────────────────────────────────
function ResultPanel({ result, loading }) {
  if (loading) return (
    <div className="result-panel">
      <div style={{ padding: "60px 0", textAlign: "center" }}>
        <div style={{ fontFamily: "var(--mono)", color: "var(--text-secondary)", fontSize: 13 }}>
          Running ML models…
        </div>
        <div className="skeleton" style={{ height: 8, marginTop: 16, borderRadius: 99 }} />
        <div className="skeleton" style={{ height: 8, marginTop: 8, borderRadius: 99, opacity: 0.5 }} />
      </div>
    </div>
  );

  if (!result) return (
    <div className="result-panel">
      <div className="result-empty">
        <span className="result-empty-icon">◎</span>
        <span>Fill the form and click Predict</span>
        <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
          Both ML models will run simultaneously
        </span>
      </div>
    </div>
  );

  const { escalation, cost } = result;

  const escalColor =
    escalation.risk_level === "High"   ? "val-red"   :
    escalation.risk_level === "Medium" ? "val-amber"  :
                                         "val-green";
  const costColor =
    cost.cost_tier === "High"   ? "val-red"   :
    cost.cost_tier === "Medium" ? "val-amber"  :
                                  "val-green";

  return (
    <div className="result-panel" style={{ animation: "fadeUp 0.3s ease" }}>
      <div className="form-title" style={{ marginBottom: 20 }}>Prediction Results</div>

      {/* Escalation */}
      <div className="result-section">
        <div className="result-section-title">Escalation model · Random Forest</div>

        <div className="result-row">
          <span className="result-key">Will escalate?</span>
          <span className={`result-val ${escalation.will_escalate ? "val-red" : "val-green"}`}>
            {escalation.will_escalate ? "YES ⚠" : "NO ✓"}
          </span>
        </div>
        <div className="result-row">
          <span className="result-key">Risk level</span>
          <span className={`result-val ${escalColor}`}>{escalation.risk_level}</span>
        </div>
        <div className="result-row">
          <span className="result-key">Raw probability</span>
          <span className="result-val val-accent">
            {(escalation.probability * 100).toFixed(1)}%
          </span>
        </div>

        <RiskBar probability={escalation.probability} />
      </div>

      {/* Cost */}
      <div className="result-section">
        <div className="result-section-title">Cost model · Gradient Boosting</div>

        <div className="result-row">
          <span className="result-key">Predicted cost</span>
          <span className="result-val val-accent">${cost.predicted_cost.toFixed(2)}</span>
        </div>
        <div className="result-row">
          <span className="result-key">Cost tier</span>
          <span className={`result-val ${costColor}`}>{cost.cost_tier}</span>
        </div>
      </div>

      {/* Action recommendation */}
      <div style={{
        background: escalation.will_escalate
          ? "rgba(240,84,84,0.08)"
          : "rgba(45,212,160,0.08)",
        border: `1px solid ${escalation.will_escalate ? "rgba(240,84,84,0.25)" : "rgba(45,212,160,0.25)"}`,
        borderRadius: "var(--radius-md)",
        padding: "14px 16px",
        fontSize: 12,
        lineHeight: 1.6,
        color: "var(--text-secondary)",
      }}>
        <strong style={{ color: "var(--text-primary)", display: "block", marginBottom: 4 }}>
          Recommended action
        </strong>
        {escalation.will_escalate
          ? "⚠ Assign a senior engineer immediately. Consider proactive client outreach to prevent escalation."
          : "✓ Standard SLA routing is fine. Auto-assign to next available L1 engineer."
        }
      </div>
    </div>
  );
}

// ── Main Predict page ─────────────────────────────────────────
export default function Predict() {
  const [form, setForm]       = useState(DEFAULT_FORM);
  const { result, loading, error, predict } = usePrediction();

  const set = (key) => (e) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  const handleSubmit = () => predict(form);

  return (
    <>
      <div className="page-header">
        <h1>ML Ticket Predictor</h1>
        <p>Predict escalation risk and cost for any incoming ticket in real-time</p>
      </div>

      {error && (
        <div style={{
          background: "rgba(240,84,84,0.1)", border: "1px solid rgba(240,84,84,0.3)",
          borderRadius: "var(--radius-md)", padding: "12px 16px",
          color: "#f05454", fontFamily: "var(--mono)", fontSize: 12, marginBottom: 20,
        }}>
          ⚠ {error} — make sure Flask backend is running on port 5000
        </div>
      )}

      <div className="predict-layout">
        {/* Form */}
        <div className="predict-form-card">
          <div className="form-title">New ticket details</div>
          <div className="form-sub">Enter ticket attributes to run both ML models</div>

          <div className="form-grid">
            <div className="form-group">
              <label>Issue category</label>
              <select value={form.issue_category} onChange={set("issue_category")}>
                {CATEGORIES.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>Priority</label>
              <select value={form.priority} onChange={set("priority")}>
                {PRIORITIES.map(p => <option key={p}>{p}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>Client type</label>
              <select value={form.client_type} onChange={set("client_type")}>
                {CLIENTS.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>

            <div className="form-group">
              <label>Month (1–12)</label>
              <input
                type="number" min={1} max={12}
                value={form.month}
                onChange={set("month")}
              />
            </div>

            <div className="form-group">
              <label>Resolution hours</label>
              <input
                type="number" min={0.5} max={120} step={0.5}
                value={form.resolution_hours}
                onChange={set("resolution_hours")}
              />
            </div>

            <div className="form-group">
              <label>Cost / engineer hour ($)</label>
              <input
                type="number" min={20} max={100}
                value={form.cost_per_hour}
                onChange={set("cost_per_hour")}
              />
            </div>
          </div>

          <button
            className="predict-btn"
            onClick={handleSubmit}
            disabled={loading}
          >
            {loading ? "Running models…" : "Run ML Prediction →"}
          </button>

          {/* Hint */}
          <div style={{
            marginTop: 16, fontSize: 11, color: "var(--text-muted)",
            fontFamily: "var(--mono)", lineHeight: 1.6,
          }}>
            Model 1: Random Forest Classifier (escalation)<br />
            Model 2: Gradient Boosting Regressor (cost)<br />
            Both trained on 80K tickets · 80/20 split
          </div>
        </div>

        {/* Results */}
        <ResultPanel result={result} loading={loading} />
      </div>

      {/* How it works */}
      <div style={{ marginTop: 32 }}>
        <div className="section-label">How the models work</div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))", gap:14 }}>
          {[
            { title:"Features used", body:"Category, priority, client type, resolution hours, cost/hour, month — all encoded and fed to both models." },
            { title:"Missing data", body:"20% of real tickets have missing fields. Our generator uses per-group median imputation before training." },
            { title:"Prediction speed", body:"Both models respond in under 50ms — well within the 5-second problem constraint." },
            { title:"Streaming scale", body:"At 50K events/second, the REST API is stateless and horizontally scalable via Gunicorn workers." },
          ].map(card => (
            <div className="chart-card" key={card.title} style={{ padding:"16px 18px" }}>
              <div className="chart-title">{card.title}</div>
              <p style={{ fontSize:12, color:"var(--text-secondary)", marginTop:6, lineHeight:1.6 }}>{card.body}</p>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
