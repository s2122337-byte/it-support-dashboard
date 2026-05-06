
import pandas as pd
import numpy as np

CATEGORIES   = ['Network', 'Hardware', 'Software', 'Security', 'Access']
PRIORITIES   = ['Critical', 'High', 'Medium', 'Low']
CLIENT_TYPES = ['Small', 'Medium', 'Enterprise']

# Resolution time benchmarks (hours) per priority
RESOLUTION_HOURS = {
    'Critical': (0.5, 4),
    'High':     (2,   10),
    'Medium':   (8,   24),
    'Low':      (24,  72),
}

# Cost per engineer hour per client type
HOURLY_COST = {
    'Small':      (25, 45),
    'Medium':     (45, 65),
    'Enterprise': (65, 95),
}


def generate_tickets(n: int = 100_000, seed: int = 42) -> pd.DataFrame:
    """
    Returns a DataFrame of n synthetic IT support tickets.
    Introduces ~20% missing values in 'satisfaction' and 'resolution_hours',
    then imputes them with per-group medians.
    """
    rng = np.random.default_rng(seed)

    # --- Core fields ---
    categories  = rng.choice(CATEGORIES,   n, p=[0.23, 0.19, 0.33, 0.15, 0.10])
    priorities  = rng.choice(PRIORITIES,   n, p=[0.10, 0.25, 0.40, 0.25])
    clients     = rng.choice(CLIENT_TYPES, n, p=[0.35, 0.40, 0.25])
    months      = rng.integers(1, 13, n)

    # Resolution hours drawn from priority-specific ranges
    res_hours = np.array([
        rng.uniform(*RESOLUTION_HOURS[p]) for p in priorities
    ])

    # Cost per hour drawn from client-type-specific ranges
    cost_per_hour = np.array([
        rng.uniform(*HOURLY_COST[c]) for c in clients
    ])

    satisfaction    = rng.uniform(1.0, 5.0, n)
    escalation_count = rng.poisson(0.3, n)

    df = pd.DataFrame({
        'ticket_id':        np.arange(1, n + 1),
        'issue_category':   categories,
        'priority':         priorities,
        'client_type':      clients,
        'month':            months,
        'resolution_hours': res_hours,
        'cost_per_hour':    cost_per_hour.round(2),
        'escalation_count': escalation_count,
        'satisfaction':     satisfaction.round(2),
    })

    # --- Introduce 20% missing data (problem constraint) ---
    for col in ['satisfaction', 'resolution_hours']:
        mask = rng.random(n) < 0.20
        df.loc[mask, col] = np.nan

    # --- Impute with per-group median ---
    df['satisfaction'] = df.groupby('issue_category')['satisfaction'].transform(
        lambda x: x.fillna(x.median())
    )
    df['resolution_hours'] = df.groupby('priority')['resolution_hours'].transform(
        lambda x: x.fillna(x.median())
    )

    # Derived columns
    df['total_cost']       = (df['resolution_hours'] * df['cost_per_hour']).round(2)
    df['is_escalated']     = (df['escalation_count'] > 0).astype(int)
    df['high_cost_ticket'] = (df['total_cost'] > df['total_cost'].quantile(0.75)).astype(int)

    return df


if __name__ == '__main__':
    df = generate_tickets()
    df.to_csv('tickets.csv', index=False)
    print(f"✅ Generated {len(df):,} tickets  |  columns: {list(df.columns)}")
    print(df.describe().round(2))
