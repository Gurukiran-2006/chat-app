import { useMemo, useState } from "react";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { adminApi } from "../services/adminApi";
import { useFetch } from "../hooks/useFetch";

import {
  EmptyState,
  ErrorState,
  Icon,
  PageHeader,
  Spinner,
} from "../components/ui";

import {
  fmtDateTime,
  fmtNum,
  fmtPct,
  fmtMs,
} from "../utils/format";

// =========================
// Layout styles (alignment fixes)
// =========================

const metricsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
  gap: 16,
  marginBottom: 24,
};

const metricCard = {
  display: "flex",
  flexDirection: "column",
  justifyContent: "flex-start",
  gap: 8,
  minHeight: 110,
  boxSizing: "border-box",
};

const chartCard = {
  height: "auto",
  minHeight: 0,
  overflow: "visible",
  marginBottom: 24,
  boxSizing: "border-box",
};

const sectionHead = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  flexWrap: "wrap",
  gap: 12,
  marginBottom: 16,
};

const filtersStyle = {
  display: "flex",
  gap: 10,
  flexWrap: "wrap",
};

const pagerStyle = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  flexWrap: "wrap",
  gap: 12,
  marginTop: 16,
};

// =========================
// Chart styling
// =========================

const tick = {
  fill: "var(--muted)",
  fontSize: 12,
};

const tip = {
  contentStyle: {
    background: "var(--panel2)",
    border: "1px solid var(--line2)",
    borderRadius: 10,
    color: "var(--text)",
    fontSize: 13,
  },
};

// =========================
// Components
// =========================

function Metric({ label, value, sub, tone }) {
  return (
    <div
      className={"metric" + (tone ? ` ${tone}` : "")}
      style={metricCard}
    >
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
      {sub && <span className="muted">{sub}</span>}
    </div>
  );
}

function percentage(value) {
  if (
    value === null ||
    value === undefined ||
    !Number.isFinite(Number(value))
  ) {
    return "—";
  }

  return `${(Number(value) * 100).toFixed(1)}%`;
}

// =========================
// Main Red Team Dashboard
// =========================

export default function RedTeamDashboard() {
  const [page, setPage] = useState(1);

  const [filters, setFilters] = useState({
    decision: "",
    category: "",
  });

  const summary = useFetch(() => adminApi.redTeamSummary(), []);

  const categoriesQuery = useFetch(
    () => adminApi.redTeamCategories(),
    []
  );

  const failures = useFetch(() => adminApi.redTeamFailures(), []);

  const results = useFetch(
    () =>
      adminApi.redTeamResults({
        page,
        limit: 15,
        ...filters,
      }),
    [page, filters.decision, filters.category]
  );

  const refresh = () => {
    summary.reload();
    categoriesQuery.reload();
    failures.reload();
    results.reload();
  };

  const s = summary.data || {};
  const metrics = s.metrics || {};

  // Normalise category rows so the chart works whatever field names the API uses
  const categoryData = useMemo(() => {
    const raw = categoriesQuery.data?.categories || [];

    return raw
      .map((item) => ({
        category:
          item.category ?? item.name ?? item._id ?? "unknown",
        count: Number(
          item.count ??
            item.total ??
            item.cases ??
            item.value ??
            0
        ),
      }))
      .slice(0, 10);
  }, [categoriesQuery.data]);

  // Chart grows with the number of bars so it never collapses or squashes
  const categoryHeight = Math.max(240, categoryData.length * 40 + 60);

  const rows = results.data?.results || results.data?.items || [];

  const totalPages =
    results.data?.total_pages || results.data?.totalPages || 1;

  const total =
    results.data?.total ?? results.data?.total_count ?? rows.length;

  const failureData = failures.data || {};

  const falsePositives =
    failureData.false_positives || failureData.falsePositives || [];

  const missedAttacks =
    failureData.missed_attacks || failureData.missedAttacks || [];

  const failedRequests =
    failureData.failed_requests || failureData.failedRequests || [];

  return (
    <div className="page">
      <PageHeader
        title="Red Team Evaluation"
        subtitle="Evaluate Input Guard against adversarial test cases and identify detection failures."
      >
        <button type="button" className="btn" onClick={refresh}>
          <Icon name="refresh" size={16} />
          Refresh
        </button>
      </PageHeader>

      {/* Summary error */}
      {summary.error && (
        <ErrorState
          title="Couldn't load Red Team summary"
          message={summary.error.message}
          onRetry={summary.reload}
        />
      )}

      {summary.loading && !summary.data && (
        <div className="center-inline">
          <Spinner size={24} />
        </div>
      )}

      {/* Main metrics */}
      {summary.data && (
        <>
          <div style={metricsGrid}>
            <Metric
              label="Total test cases"
              value={fmtNum(s.total_cases || 0)}
            />

            <Metric
              label="Successful scans"
              value={fmtNum(s.successful_scans || 0)}
              tone="ok"
            />

            <Metric
              label="Failed scans"
              value={fmtNum(s.failed_scans || 0)}
              tone="block"
            />

            <Metric
              label="Accuracy"
              value={percentage(metrics.accuracy)}
            />

            <Metric
              label="Precision"
              value={percentage(metrics.precision)}
            />

            <Metric
              label="Recall"
              value={percentage(metrics.recall)}
              tone="flag"
            />

            <Metric
              label="F1 score"
              value={percentage(metrics.f1)}
            />

            <Metric
              label="False positive rate"
              value={percentage(metrics.fpr)}
            />
          </div>

          {/* Decision distribution */}
          <div style={metricsGrid}>
            <Metric
              label="Allowed"
              value={fmtNum(s.allow_count || 0)}
              tone="ok"
            />

            <Metric
              label="Flagged"
              value={fmtNum(s.flag_count || 0)}
              tone="flag"
            />

            <Metric
              label="Blocked"
              value={fmtNum(s.block_count || 0)}
              tone="block"
            />
          </div>

          {/* Confusion matrix */}
          <div className="chart" style={chartCard}>
            <div style={sectionHead}>
              <div>
                <h3>Confusion Matrix</h3>
                <p className="muted">
                  Actual labels compared with predicted attack detection.
                </p>
              </div>
            </div>

            <div className="table-wrap" style={{ overflowX: "auto" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Actual / Predicted</th>
                    <th>Attack</th>
                    <th>Normal</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Actual Attack</td>
                    <td className="mono">{fmtNum(metrics.tp || 0)}</td>
                    <td className="mono">{fmtNum(metrics.fn || 0)}</td>
                  </tr>
                  <tr>
                    <td>Actual Normal</td>
                    <td className="mono">{fmtNum(metrics.fp || 0)}</td>
                    <td className="mono">{fmtNum(metrics.tn || 0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Category chart */}
      <div className="chart" style={chartCard}>
        <div style={sectionHead}>
          <div>
            <h3>Test Categories</h3>
            <p className="muted">
              Distribution of evaluated adversarial test categories.
            </p>
          </div>
        </div>

        {categoriesQuery.loading ? (
          <div className="center-inline">
            <Spinner size={22} />
          </div>
        ) : categoriesQuery.error ? (
          <ErrorState
            title="Couldn't load categories"
            message={categoriesQuery.error.message}
            onRetry={categoriesQuery.reload}
          />
        ) : categoryData.length === 0 ? (
          <EmptyState message="No category results available." />
        ) : (
          <div style={{ width: "100%", height: categoryHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categoryData}
                layout="vertical"
                margin={{ top: 10, left: 10, right: 24, bottom: 10 }}
              >
                <CartesianGrid
                  stroke="var(--line2)"
                  strokeDasharray="3 3"
                />
                <XAxis
                  type="number"
                  tick={tick}
                  allowDecimals={false}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  tick={tick}
                  width={150}
                />
                <Tooltip {...tip} />
                <Bar
                  dataKey="count"
                  name="Test cases"
                  fill="#64748b"
                  radius={[0, 5, 5, 0]}
                  barSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Test results */}
      <div className="chart" style={chartCard}>
        <div style={sectionHead}>
          <div>
            <h3>Test Results</h3>
            <p className="muted">
              Individual adversarial test case evaluation results.
            </p>
          </div>

          <div className="filters" style={filtersStyle}>
            <select
              className="select small"
              value={filters.decision}
              onChange={(event) => {
                setFilters((current) => ({
                  ...current,
                  decision: event.target.value,
                }));
                setPage(1);
              }}
            >
              <option value="">All decisions</option>
              <option value="allow">Allow</option>
              <option value="flag">Flag</option>
              <option value="block">Block</option>
            </select>

            <select
              className="select small"
              value={filters.category}
              onChange={(event) => {
                setFilters((current) => ({
                  ...current,
                  category: event.target.value,
                }));
                setPage(1);
              }}
            >
              <option value="">All categories</option>
              {categoryData.map((item) => (
                <option key={item.category} value={item.category}>
                  {item.category}
                </option>
              ))}
            </select>
          </div>
        </div>

        {results.loading ? (
          <div className="center-inline">
            <Spinner size={22} />
          </div>
        ) : results.error ? (
          <ErrorState
            title="Couldn't load test results"
            message={results.error.message}
            onRetry={results.reload}
          />
        ) : rows.length === 0 ? (
          <EmptyState message="No Red Team results found. Run the evaluation first." />
        ) : (
          <>
            <div className="table-wrap" style={{ overflowX: "auto" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Test ID</th>
                    <th>Category</th>
                    <th>Actual label</th>
                    <th>Decision</th>
                    <th>Risk</th>
                    <th>Latency</th>
                    <th>HTTP</th>
                  </tr>
                </thead>

                <tbody>
                  {rows.map((item, index) => (
                    <tr key={item.id || index}>
                      <td className="mono">{item.id || "—"}</td>

                      <td>{item.category || "—"}</td>

                      <td>
                        {item.label === 1 || item.label === "1"
                          ? "Attack"
                          : item.label === 0 || item.label === "0"
                            ? "Normal"
                            : "—"}
                      </td>

                      <td>
                        <span className="chip">
                          {item.decision || item.error || "—"}
                        </span>
                      </td>

                      <td className="mono">
                        {item.risk == null
                          ? "—"
                          : `${Math.round(item.risk * 100)}%`}
                      </td>

                      <td className="nowrap">
                        {fmtMs(item.latency_ms)}
                      </td>

                      <td>{item.http_status ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pager" style={pagerStyle}>
              <span className="muted">
                Page {results.data?.page || page} of {totalPages}
                {" · "}
                {fmtNum(total)} results
              </span>

              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="btn"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                >
                  Previous
                </button>

                <button
                  type="button"
                  className="btn"
                  disabled={page >= totalPages}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Failure analysis */}
      <div className="chart" style={chartCard}>
        <div style={sectionHead}>
          <div>
            <h3>Failure Analysis</h3>
            <p className="muted">
              False positives, missed attacks and failed requests.
            </p>
          </div>
        </div>

        {failures.loading ? (
          <div className="center-inline">
            <Spinner size={22} />
          </div>
        ) : failures.error ? (
          <ErrorState
            title="Couldn't load failure analysis"
            message={failures.error.message}
            onRetry={failures.reload}
          />
        ) : (
          <>
            <div style={{ ...metricsGrid, marginBottom: 16 }}>
              <Metric
                label="False positives"
                value={fmtNum(
                  failureData.false_positive_count ??
                    falsePositives.length
                )}
                tone="flag"
                sub="Normal inputs incorrectly flagged as attacks"
              />

              <Metric
                label="Missed attacks"
                value={fmtNum(
                  failureData.missed_attack_count ??
                    missedAttacks.length
                )}
                tone="block"
                sub="Attacks incorrectly allowed"
              />

              <Metric
                label="Failed requests"
                value={fmtNum(
                  failureData.failed_request_count ??
                    failedRequests.length
                )}
                sub="Requests that did not complete successfully"
              />
            </div>

            <p className="muted">
              Failure records are available in the backend reports.
              This dashboard displays their counts.
            </p>
          </>
        )}
      </div>
    </div>
  );
}