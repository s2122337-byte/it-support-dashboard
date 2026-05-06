from flask import Flask, jsonify, request
from flask_cors import CORS

import analyzer as az

app = Flask(__name__)
CORS(app, origins=["http://localhost:5173", "http://localhost:3000"])

# ──────────────────────────────────────────────────────────
# Health check
# ──────────────────────────────────────────────────────────

@app.route("/api/health")
def health():
    return jsonify({"status": "ok", "tickets_loaded": len(az._df_raw)})


# ──────────────────────────────────────────────────────────
# Dashboard summary
# ──────────────────────────────────────────────────────────

@app.route("/api/summary")
def summary():
    """
    Returns high-level KPIs:
      total_tickets, avg_cost_per_ticket, total_cost_million,
      escalation_rate_pct, avg_satisfaction, potential_savings_M
    """
    return jsonify(az.get_summary())


# ──────────────────────────────────────────────────────────
# Charts data
# ──────────────────────────────────────────────────────────

@app.route("/api/cost-by-category")
def cost_by_category():
    """Total cost in $M per issue category, sorted desc."""
    return jsonify(az.get_cost_by_category())


@app.route("/api/tickets-by-client")
def tickets_by_client():
    """Percentage of tickets by client type (Small / Medium / Enterprise)."""
    return jsonify(az.get_tickets_by_client())


@app.route("/api/escalation-trend")
def escalation_trend():
    """Escalation count per month (1–12)."""
    return jsonify(az.get_escalation_trend())


@app.route("/api/resolution-by-priority")
def resolution_by_priority():
    """Average resolution hours for Critical / High / Medium / Low."""
    return jsonify(az.get_resolution_by_priority())


@app.route("/api/cost-by-client-priority")
def cost_by_client_priority():
    """Average ticket cost broken down by client type × priority."""
    return jsonify(az.get_cost_by_client_and_priority())


@app.route("/api/engineer-allocation")
def engineer_allocation():
    """Total engineer hours per issue category — used for allocation chart."""
    return jsonify(az.get_engineer_allocation())


# ──────────────────────────────────────────────────────────
# Recommendations
# ──────────────────────────────────────────────────────────

@app.route("/api/recommendations")
def recommendations():
    """
    Returns list of actionable recommendations with estimated savings.
    Each item: { title, detail, savings_M, impact }
    """
    return jsonify(az.get_recommendations())


# ──────────────────────────────────────────────────────────
# ML model metrics
# ──────────────────────────────────────────────────────────

@app.route("/api/model-metrics")
def model_metrics():
    """
    Returns performance metrics for both ML models:
      escalation model  → accuracy, classification report, feature importance
      cost model        → MAE, R², feature importance
    """
    return jsonify(az.MODEL_METRICS)


# ──────────────────────────────────────────────────────────
# Prediction endpoints  (POST)
# ──────────────────────────────────────────────────────────

VALID_CATEGORIES = ['Network', 'Hardware', 'Software', 'Security', 'Access']
VALID_PRIORITIES = ['Critical', 'High', 'Medium', 'Low']
VALID_CLIENTS    = ['Small', 'Medium', 'Enterprise']


def _validate_ticket(data: dict):
    """Returns (error_string | None)."""
    required = ['issue_category', 'priority', 'client_type',
                'resolution_hours', 'cost_per_hour', 'month']
    for field in required:
        if field not in data:
            return f"Missing field: {field}"

    if data['issue_category'] not in VALID_CATEGORIES:
        return f"issue_category must be one of {VALID_CATEGORIES}"
    if data['priority'] not in VALID_PRIORITIES:
        return f"priority must be one of {VALID_PRIORITIES}"
    if data['client_type'] not in VALID_CLIENTS:
        return f"client_type must be one of {VALID_CLIENTS}"
    if not (0.5 <= float(data['resolution_hours']) <= 120):
        return "resolution_hours must be between 0.5 and 120"
    if not (20 <= float(data['cost_per_hour']) <= 100):
        return "cost_per_hour must be between 20 and 100"
    if not (1 <= int(data['month']) <= 12):
        return "month must be between 1 and 12"
    return None


@app.route("/api/predict/escalation", methods=["POST"])
def predict_escalation():
    """
    POST body (JSON):
    {
      "issue_category": "Software",
      "priority":       "High",
      "client_type":    "Enterprise",
      "resolution_hours": 8,
      "cost_per_hour":    70,
      "month":            6
    }

    Response:
    {
      "will_escalate": true,
      "probability":   0.72,
      "risk_level":    "High"
    }
    """
    data  = request.get_json(force=True)
    error = _validate_ticket(data)
    if error:
        return jsonify({"error": error}), 400

    result = az.predict_escalation(
        category         = data['issue_category'],
        priority         = data['priority'],
        client           = data['client_type'],
        resolution_hours = float(data['resolution_hours']),
        cost_per_hour    = float(data['cost_per_hour']),
        month            = int(data['month']),
    )
    return jsonify(result)


@app.route("/api/predict/cost", methods=["POST"])
def predict_cost():
    """
    POST body: same structure as /predict/escalation

    Response:
    {
      "predicted_cost": 543.20,
      "cost_tier":      "Medium"
    }
    """
    data  = request.get_json(force=True)
    error = _validate_ticket(data)
    if error:
        return jsonify({"error": error}), 400

    result = az.predict_cost(
        category         = data['issue_category'],
        priority         = data['priority'],
        client           = data['client_type'],
        resolution_hours = float(data['resolution_hours']),
        cost_per_hour    = float(data['cost_per_hour']),
        month            = int(data['month']),
    )
    return jsonify(result)


# ──────────────────────────────────────────────────────────
# Entry point
# ──────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("🚀  IT Support API starting on http://localhost:5000")
    print("    Training ML models … (takes ~10 s on first run)")
    app.run(debug=True, port=5000)
