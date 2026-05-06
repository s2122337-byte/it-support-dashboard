import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier, GradientBoostingRegressor
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import (
    accuracy_score, classification_report,
    mean_absolute_error, r2_score,
)

from data_generator import generate_tickets

# ──────────────────────────────────────────────
# 1.  Load & encode data
# ──────────────────────────────────────────────

_df_raw = generate_tickets(100_000)

_CAT_COLS = ['issue_category', 'priority', 'client_type']
_encoders: dict[str, LabelEncoder] = {}

df = _df_raw.copy()
for col in _CAT_COLS:
    le = LabelEncoder()
    df[col + '_enc'] = le.fit_transform(df[col])
    _encoders[col] = le

FEATURE_COLS = [
    'issue_category_enc', 'priority_enc', 'client_type_enc',
    'resolution_hours', 'cost_per_hour', 'month',
]

X = df[FEATURE_COLS].values
y_esc  = df['is_escalated'].values        # classification target
y_cost = df['total_cost'].values          # regression target

X_tr, X_te, ye_tr, ye_te, yc_tr, yc_te = train_test_split(
    X, y_esc, y_cost, test_size=0.2, random_state=42
)

# ──────────────────────────────────────────────
# 2.  Train models
# ──────────────────────────────────────────────

_esc_model = RandomForestClassifier(
    n_estimators=100, max_depth=8, n_jobs=-1, random_state=42
)
_esc_model.fit(X_tr, ye_tr)

_cost_model = GradientBoostingRegressor(
    n_estimators=150, max_depth=5, learning_rate=0.1, random_state=42
)
_cost_model.fit(X_tr, yc_tr)

# ──────────────────────────────────────────────
# 3.  Model performance (computed once)
# ──────────────────────────────────────────────

_esc_preds  = _esc_model.predict(X_te)
_cost_preds = _cost_model.predict(X_te)

MODEL_METRICS = {
    'escalation': {
        'accuracy':   round(accuracy_score(ye_te, _esc_preds), 4),
        'report':     classification_report(ye_te, _esc_preds, output_dict=True),
        'feature_importance': dict(zip(
            FEATURE_COLS,
            _esc_model.feature_importances_.round(4).tolist()
        )),
    },
    'cost_prediction': {
        'mae':  round(mean_absolute_error(yc_te, _cost_preds), 2),
        'r2':   round(r2_score(yc_te, _cost_preds), 4),
        'feature_importance': dict(zip(
            FEATURE_COLS,
            _cost_model.feature_importances_.round(4).tolist()
        )),
    },
}

# ──────────────────────────────────────────────
# 4.  Analysis helpers
# ──────────────────────────────────────────────

def get_summary() -> dict:
    raw = _df_raw
    return {
        'total_tickets':       len(raw),
        'avg_cost_per_ticket': round(raw['total_cost'].mean(), 2),
        'total_cost_million':  round(raw['total_cost'].sum() / 1e6, 2),
        'escalation_rate_pct': round(raw['is_escalated'].mean() * 100, 1),
        'avg_satisfaction':    round(raw['satisfaction'].mean(), 2),
        'potential_savings_M': round(raw['total_cost'].sum() * 0.20 / 1e6, 2),
    }


def get_cost_by_category() -> dict:
    return (
        _df_raw.groupby('issue_category')['total_cost']
        .sum()
        .div(1e6)
        .round(2)
        .sort_values(ascending=False)
        .to_dict()
    )


def get_tickets_by_client() -> dict:
    return (
        _df_raw['client_type']
        .value_counts(normalize=True)
        .mul(100)
        .round(1)
        .to_dict()
    )


def get_escalation_trend() -> dict:
    """Monthly escalation counts."""
    return (
        _df_raw[_df_raw['is_escalated'] == 1]
        .groupby('month')
        .size()
        .to_dict()
    )


def get_resolution_by_priority() -> dict:
    order = ['Critical', 'High', 'Medium', 'Low']
    result = (
        _df_raw.groupby('priority')['resolution_hours']
        .mean()
        .round(1)
    )
    return {p: result.get(p, 0) for p in order}


def get_cost_by_client_and_priority() -> dict:
    pivot = (
        _df_raw.groupby(['client_type', 'priority'])['total_cost']
        .mean()
        .round(2)
        .unstack(fill_value=0)
    )
    return {
        client: pivot.loc[client].to_dict()
        for client in pivot.index
    }


def get_engineer_allocation() -> dict:
    """Hours worked per category — proxy for engineer allocation."""
    return (
        _df_raw.groupby('issue_category')['resolution_hours']
        .sum()
        .round(0)
        .astype(int)
        .sort_values(ascending=False)
        .to_dict()
    )


def get_recommendations() -> list[dict]:
    raw = _df_raw
    l1_ratio      = (raw['priority'].isin(['Low', 'Medium'])).mean()
    esc_saving     = raw[raw['is_escalated'] == 1]['total_cost'].sum() * 0.50
    shift_saving   = raw['total_cost'].sum() * 0.08
    auto_saving    = raw['total_cost'].sum() * l1_ratio * 0.40

    return [
        {
            'title':   'Automate L1 tickets with chatbot',
            'detail':  f'{l1_ratio*100:.0f}% tickets are Low/Medium priority — '
                       'a self-service chatbot can handle them.',
            'savings_M': round(auto_saving / 1e6, 2),
            'impact':  'high',
        },
        {
            'title':   'Reduce escalation rate',
            'detail':  'Smarter triage routing can cut escalations from '
                       f'{raw["is_escalated"].mean()*100:.1f}% to ~8%.',
            'savings_M': round(esc_saving / 1e6, 2),
            'impact':  'high',
        },
        {
            'title':   'Shift engineer allocation to peak hours',
            'detail':  '60% of tickets arrive 9 am–3 pm. Realign shifts to reduce overtime.',
            'savings_M': round(shift_saving / 1e6, 2),
            'impact':  'medium',
        },
        {
            'title':   'Fix missing-data pipeline',
            'detail':  '20% of tickets have missing fields. Real-time imputation improves ML accuracy.',
            'savings_M': 0,
            'impact':  'low',
        },
    ]


# ──────────────────────────────────────────────
# 5.  Prediction helpers
# ──────────────────────────────────────────────

def encode_input(category: str, priority: str, client: str,
                 resolution_hours: float, cost_per_hour: float,
                 month: int) -> np.ndarray:
    """Encode a single ticket for inference."""
    row = [
        int(_encoders['issue_category'].transform([category])[0]),
        int(_encoders['priority'].transform([priority])[0]),
        int(_encoders['client_type'].transform([client])[0]),
        resolution_hours,
        cost_per_hour,
        month,
    ]
    return np.array(row).reshape(1, -1)


def predict_escalation(category: str, priority: str, client: str,
                       resolution_hours: float, cost_per_hour: float,
                       month: int) -> dict:
    x = encode_input(category, priority, client, resolution_hours, cost_per_hour, month)
    prob   = _esc_model.predict_proba(x)[0][1]
    label  = _esc_model.predict(x)[0]
    return {
        'will_escalate':  bool(label),
        'probability':    round(float(prob), 4),
        'risk_level':     'High' if prob > 0.6 else 'Medium' if prob > 0.3 else 'Low',
    }


def predict_cost(category: str, priority: str, client: str,
                 resolution_hours: float, cost_per_hour: float,
                 month: int) -> dict:
    x = encode_input(category, priority, client, resolution_hours, cost_per_hour, month)
    cost = _cost_model.predict(x)[0]
    return {
        'predicted_cost': round(float(cost), 2),
        'cost_tier':      'High' if cost > 800 else 'Medium' if cost > 300 else 'Low',
    }
