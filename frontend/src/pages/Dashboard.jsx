import {
  Bar, Doughnut, Line, Radar
} from "react-chartjs-2";
import {
  Chart as ChartJS,
  CategoryScale, LinearScale, RadialLinearScale,
  BarElement, ArcElement, LineElement, PointElement,
  Filler, Tooltip, Legend,
} from "chart.js";
import { useDashboard } from "../hooks/useApi";

ChartJS.register(
  CategoryScale, LinearScale, RadialLinearScale,
  BarElement, ArcElement, LineElement, PointElement,
  Filler, Tooltip, Legend
);

// ── Design tokens matching CSS vars ──────────────────────────
const C = {
  accent:  "#4d8ef8",
  green:   "#2dd4a0",
  amber:   "#f5a623",
  red:     "#f05454",
  purple:  "#a78bfa",
  text:    "#7a8499",
  border:  "#232836",
};

const FONT = { family: "'DM Mono', monospace", size: 11 };

const BASE_OPTS = {
  responsive: true,
  maintainAspectRatio: false,
  plugins: { legend: { display: false } },
  scales: {
    x: {
      grid: { color: C.border },
      ticks: { color: C.text, font: FONT },
    },
    y: {
      grid: { color: C.border },
      ticks: { color: C.text, font: FONT },
    },
  },
};

// ── Skeleton placeholder ──────────────────────────────────────
function Skel({ h = 200 }) {
  return <div className="skeleton" style={{ height: h, borderRadius: 10 }} />;
}

// ── KPI card ──────────────────────────────────────────────────
function KpiCard({ label, value, change, changeType, color, delay }) {
  return (
    <div
      className="kpi-card"
      style={{ "--accent-color": color, animationDelay: `${delay}ms` }}
    >
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}</div>
      {change && (
        <div className={`kpi-change ${changeType}`}>{change}</div>
      )}
    </div>
  );
}

// ── Main Dashboard ────────────────────────────────────────────
export default function Dashboard() {
  const { data, loading, error } = useDashboard();

  if (error) return (
    <div style={{ color: "#f05454", fontFamily: "var(--mono)", padding: 24 }}>
      ⚠ Backend not connected. Run: <code>python app.py</code><br />
      Error: {error}
    </div>
  );

  // ── KPIs ──────────────────────────────────────────────────
  const kpis = data ? [
    {
      label: "Total Tickets / Year",
      value: (data.summary.total_tickets / 1e6).toFixed(1) + "M",
      change: "↑ 2M target scale",
      changeType: "up",
      color: C.accent,
    },
    {
      label: "Avg Cost / Ticket",
      value: "$" + data.summary.avg_cost_per_ticket,
      change: "↓ 20% target reduction",
      changeType: "down",
      color: C.amber,
    },
    {
      label: "Escalation Rate",
      value: data.summary.escalation_rate_pct + "%",
      change: "↓ Target: 8%",
      changeType: "warn",
      color: C.red,
    },
    {
      label: "Satisfaction Score",
      value: data.summary.avg_satisfaction + " / 5",
      change: "↑ Target: 4.2",
      changeType: "up",
      color: C.green,
    },
    {
      label: "Potential Savings",
      value: "$" + data.summary.potential_savings_M + "M",
      change: "↑ 20% cost reduction",
      changeType: "up",
      color: C.purple,
    },
  ] : [];

  // ── Chart datasets ────────────────────────────────────────
  const costCatData = data && {
    labels: Object.keys(data.costCat),
    datasets: [{
      data: Object.values(data.costCat),
      backgroundColor: [C.accent, C.green, C.red, C.amber, C.purple],
      borderRadius: 5,
      borderSkipped: false,
    }],
  };

  const clientData = data && {
    labels: Object.keys(data.clients),
    datasets: [{
      data: Object.values(data.clients),
      backgroundColor: [C.accent, C.green, C.amber],
      borderWidth: 0,
      hoverOffset: 6,
    }],
  };

  const escalationData = data && {
    labels: Object.keys(data.escalation).map(m =>
      ["","Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+m]
    ),
    datasets: [{
      label: "Escalations",
      data: Object.values(data.escalation),
      borderColor: C.red,
      backgroundColor: "rgba(240,84,84,0.10)",
      fill: true,
      tension: 0.4,
      pointRadius: 4,
      pointBackgroundColor: C.red,
    }],
  };

  const resolutionData = data && {
    labels: Object.keys(data.resolution),
    datasets: [{
      label: "Avg Hours",
      data: Object.values(data.resolution),
      backgroundColor: [C.red, C.amber, C.accent, C.green],
      borderRadius: 5,
      borderSkipped: false,
    }],
  };

  const allocationData = data && {
    labels: Object.keys(data.allocation),
    datasets: [{
      label: "Engineer Hours",
      data: Object.values(data.allocation),
      backgroundColor: "rgba(77,142,248,0.15)",
      borderColor: C.accent,
      borderWidth: 2,
      pointBackgroundColor: C.accent,
      pointRadius: 4,
      fill: true,
    }],
  };

  const impactIcons = { high: "🔥", medium: "⚡", low: "💡" };

  return (
    <>
      {/* Header */}
      <div className="page-header">
        <h1>IT Support Cost Intelligence</h1>
        <p>Real-time analysis of 2M support tickets · FY 2024</p>
      </div>

      {/* KPI row */}
      <div className="kpi-grid">
        {loading
          ? Array(5).fill(0).map((_, i) => <Skel key={i} h={100} />)
          : kpis.map((k, i) => <KpiCard key={k.label} {...k} delay={i * 60} />)
        }
      </div>

      {/* Row 1: Cost by category + Client donut */}
      <div className="section-label">Cost analysis</div>
      <div className="chart-grid" style={{ marginBottom: 18 }}>
        <div className="chart-card">
          <div className="chart-title">Total cost by issue category</div>
          <div className="chart-sub">In $ millions · current year</div>
          {loading
            ? <Skel h={220} />
            : <div style={{ height: 220 }}>
                <Bar data={costCatData} options={{
                  ...BASE_OPTS,
                  plugins: { legend: { display: false } },
                  scales: {
                    ...BASE_OPTS.scales,
                    y: { ...BASE_OPTS.scales.y, ticks: { ...BASE_OPTS.scales.y.ticks, callback: v => "$" + v + "M" } },
                  },
                }} />
              </div>
          }
        </div>

        <div className="chart-card">
          <div className="chart-title">Ticket distribution by client type</div>
          <div className="chart-sub">% of total volume</div>
          {loading
            ? <Skel h={220} />
            : <>
                <div style={{ display:"flex", gap:16, marginBottom:12 }}>
                  {data && Object.entries(data.clients).map(([k, v], i) => (
                    <span key={k} style={{ display:"flex", alignItems:"center", gap:5, fontSize:11, color:C.text, fontFamily:"var(--mono)" }}>
                      <span style={{ width:10, height:10, borderRadius:2, background:[C.accent,C.green,C.amber][i], display:"inline-block" }} />
                      {k} {v.toFixed(0)}%
                    </span>
                  ))}
                </div>
                <div style={{ height: 185 }}>
                  <Doughnut data={clientData} options={{
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    cutout: "68%",
                  }} />
                </div>
              </>
          }
        </div>
      </div>

      {/* Row 2: Escalation trend + Resolution by priority */}
      <div className="section-label">Operations</div>
      <div className="chart-grid" style={{ marginBottom: 18 }}>
        <div className="chart-card">
          <div className="chart-title">Monthly escalation trend</div>
          <div className="chart-sub">Count of escalated tickets per month</div>
          {loading
            ? <Skel h={210} />
            : <div style={{ height: 210 }}>
                <Line data={escalationData} options={BASE_OPTS} />
              </div>
          }
        </div>

        <div className="chart-card">
          <div className="chart-title">Avg resolution time by priority</div>
          <div className="chart-sub">Hours · lower is better</div>
          {loading
            ? <Skel h={210} />
            : <div style={{ height: 210 }}>
                <Bar data={resolutionData} options={{
                  ...BASE_OPTS,
                  indexAxis: "y",
                  scales: {
                    x: { ...BASE_OPTS.scales.x, ticks: { ...BASE_OPTS.scales.x.ticks, callback: v => v + "h" } },
                    y: BASE_OPTS.scales.y,
                  },
                }} />
              </div>
          }
        </div>
      </div>

      {/* Row 3: Radar + Recs */}
      <div className="section-label">Engineer allocation & recommendations</div>
      <div className="chart-grid-3" style={{ marginBottom: 28 }}>
        <div className="chart-card">
          <div className="chart-title">AI cost-cutting recommendations</div>
          <div className="chart-sub">Ranked by estimated annual savings</div>
          {loading
            ? <Skel h={200} />
            : <div className="rec-grid" style={{ marginBottom: 0 }}>
                {data.recs.map((r) => (
                  <div className="rec-card" key={r.title}>
                    <div className="rec-card-header">
                      <span className="rec-icon">{impactIcons[r.impact]}</span>
                      <span className="rec-title">
                        {r.title}
                        <span className={`impact-pill impact-${r.impact}`}>{r.impact}</span>
                      </span>
                    </div>
                    <p className="rec-detail">{r.detail}</p>
                    {r.savings_M > 0 && (
                      <span className="rec-saving">Save ~${r.savings_M}M / yr</span>
                    )}
                  </div>
                ))}
              </div>
          }
        </div>

        <div className="chart-card">
          <div className="chart-title">Engineer hours by category</div>
          <div className="chart-sub">Workload radar</div>
          {loading
            ? <Skel h={220} />
            : <div style={{ height: 220 }}>
                <Radar data={allocationData} options={{
                  responsive: true, maintainAspectRatio: false,
                  plugins: { legend: { display: false } },
                  scales: {
                    r: {
                      grid: { color: C.border },
                      angleLines: { color: C.border },
                      ticks: { display: false },
                      pointLabels: { color: C.text, font: FONT },
                    },
                  },
                }} />
              </div>
          }
        </div>
      </div>

      {/* Model metrics footer */}
      {data && (
        <>
          <div className="section-label">ML model performance</div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(160px,1fr))", gap:12, marginBottom:28 }}>
            {[
              { label:"Escalation Accuracy", val: (data.metrics.escalation.accuracy * 100).toFixed(1) + "%" },
              { label:"Cost Prediction MAE", val: "$" + data.metrics.cost_prediction.mae },
              { label:"Cost Model R²",       val: data.metrics.cost_prediction.r2 },
              { label:"Training Samples",    val: "80K" },
            ].map(m => (
              <div className="metric-mini" key={m.label}>
                <div className="metric-mini-label">{m.label}</div>
                <div className="metric-mini-val">{m.val}</div>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}
