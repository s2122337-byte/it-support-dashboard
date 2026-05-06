import { useState, useEffect, useCallback } from "react";

const BASE = "http://localhost:5000/api";

// Generic fetcher
async function apiFetch(path) {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`API error ${res.status}: ${path}`);
  return res.json();
}

// Generic POST
async function apiPost(path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}

// ── Dashboard data ────────────────────────────────────────────
export function useDashboard() {
  const [data, setData]     = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]   = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const [summary, costCat, clients, escalation, resolution, allocation, recs, metrics] =
          await Promise.all([
            apiFetch("/summary"),
            apiFetch("/cost-by-category"),
            apiFetch("/tickets-by-client"),
            apiFetch("/escalation-trend"),
            apiFetch("/resolution-by-priority"),
            apiFetch("/engineer-allocation"),
            apiFetch("/recommendations"),
            apiFetch("/model-metrics"),
          ]);
        setData({ summary, costCat, clients, escalation, resolution, allocation, recs, metrics });
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  return { data, loading, error };
}

// ── ML Prediction ─────────────────────────────────────────────
export function usePrediction() {
  const [result, setResult]   = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);

  const predict = useCallback(async (formData) => {
    setLoading(true);
    setError(null);
    try {
      const [escalation, cost] = await Promise.all([
        apiPost("/predict/escalation", formData),
        apiPost("/predict/cost", formData),
      ]);
      setResult({ escalation, cost });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  return { result, loading, error, predict };
}
