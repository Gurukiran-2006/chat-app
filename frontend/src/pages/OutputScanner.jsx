import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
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
  fmtDay,
  fmtMs,
  fmtNum,
  fmtPct,
} from "../utils/format";

// =========================
// Layout styles (alignment fixes)
// =========================

const metricsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: 16,
  marginBottom: 24,
};

const metricCard = {
  display: "flex",
  flexDirection: "column",
  justifyContent: "flex-start",
  gap: 8,
  minHeight: 130,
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

const chartBox = {
  width: "100%",
  height: 300,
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
  labelStyle: {
    color: "var(--muted)",
  },
};

// =========================
// Metric component
// =========================

function Metric({ label, value, sub, tone }) {
  return (
    <div
      className={"metric" + (tone ? ` ${tone}` : "")}
      style={metricCard}
    >
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
      {/* Always render sub line so every card has the same height/alignment */}
      <span className="muted" style={{ minHeight: 18 }}>
        {sub || "\u00A0"}
      </span>
    </div>
  );
}

// =========================
// Info row (drawer)
// =========================

function Info({ label, value }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 6,
        padding: "13px 0",
        borderBottom: "1px solid var(--line2)",
        minWidth: 0,
      }}
    >
      <span className="muted">{label}</span>
      <strong style={{ overflowWrap: "anywhere" }}>
        {value ?? "—"}
      </strong>
    </div>
  );
}

// =========================
// Formatting helper
// =========================

function formatRisk(risk) {
  if (risk === null || risk === undefined) {
    return "—";
  }

  return `${Math.round(risk * 100)}%`;
}

// =========================
// Output Scan Details Drawer
// =========================

function OutputScanDrawer({ id, onClose }) {
  const detail = useFetch(
    () => adminApi.outputScan(id),
    [id]
  );

  const scan = detail.data?.scan;

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return createPortal(
    <div
      onClick={onClose}
      role="presentation"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 2147483000,
        background: "rgba(0, 0, 0, 0.7)",
        display: "flex",
        justifyContent: "flex-end",
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="output-drawer-title"
        onClick={(event) => event.stopPropagation()}
        style={{
          width: "min(520px, 100%)",
          height: "100%",
          overflowY: "auto",
          padding: 24,
          boxSizing: "border-box",
          background: "var(--panel, #171e2d)",
          color: "var(--text, #ffffff)",
          borderLeft: "1px solid var(--line2, #30394b)",
          boxShadow: "-10px 0 35px rgba(0,0,0,0.3)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            gap: 16,
            marginBottom: 24,
          }}
        >
          <div>
            <h2 id="output-drawer-title">Output Scan Details</h2>
            <p className="muted">Security scan record</p>
          </div>

          <button
            type="button"
            className="btn"
            onClick={onClose}
            aria-label="Close details"
          >
            <Icon name="x" />
          </button>
        </div>

        {detail.loading && (
          <div className="center-inline">
            <Spinner size={24} />
            <span>Loading scan details...</span>
          </div>
        )}

        {detail.error && (
          <ErrorState
            title="Couldn't load scan details"
            message={detail.error.message}
            onRetry={detail.reload}
          />
        )}

        {scan && (
          <div>
            <Info label="Scan ID" value={scan._id} />
            <Info label="Date" value={fmtDateTime(scan.createdAt)} />
            <Info label="User" value={scan.user?.name || "Unknown"} />
            <Info label="Email" value={scan.user?.email || "—"} />
            <Info label="Status" value={scan.status} />
            <Info label="Action" value={scan.action} />
            <Info label="Risk score" value={formatRisk(scan.risk)} />
            <Info label="Scan duration" value={fmtMs(scan.roundTripMs)} />
            <Info label="Conversation ID" value={scan.conversation || "—"} />
            <Info label="Message ID" value={scan.message || "—"} />

            <div style={{ paddingTop: 18 }}>
              <span className="muted">Detected categories</span>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: 8,
                  marginTop: 12,
                }}
              >
                {scan.categories?.length ? (
                  scan.categories.map((category) => (
                    <span className="chip" key={category}>
                      {category}
                    </span>
                  ))
                ) : (
                  <span className="muted">No categories detected</span>
                )}
              </div>
            </div>
          </div>
        )}

        {!detail.loading && !detail.error && !scan && (
          <EmptyState message="No scan details were returned." />
        )}
      </aside>
    </div>,
    document.body
  );
}

// =========================
// Main Output Scanner
// =========================

export default function OutputScanner() {
  const [days, setDays] = useState(30);

  const [filters, setFilters] = useState({
    status: "",
    action: "",
  });

  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);

  const summary = useFetch(() => adminApi.outputSummary(), []);

  const series = useFetch(
    () => adminApi.outputTimeseries(days),
    [days]
  );

  const cats = useFetch(() => adminApi.outputCategories(), []);

  const scans = useFetch(
    () =>
      adminApi.outputScans({
        page,
        limit: 15,
        ...filters,
      }),
    [page, filters.status, filters.action]
  );

  const refresh = () => {
    [summary, series, cats, scans].forEach((query) => query.reload());
  };

  const trend = useMemo(
    () =>
      (series.data?.data || []).map((item) => ({
        date: fmtDay(item._id),
        Scanned: item.total,
        Blocked: item.blocked,
        Redacted: item.redacted,
        Failed: item.failed,
      })),
    [series.data]
  );

  const categories = (cats.data?.categories || []).slice(0, 10);

  const s = summary.data;
  const statuses = s?.statuses || {};
  const total = s?.totalScans || 0;

  // With a single day of data, lines can't be drawn — show dots instead
  const showDots = trend.length <= 1;
  const dotFor = (color) =>
    showDots ? { r: 5, fill: color, stroke: color } : false;

  // Category chart grows with the number of bars so labels never squash
  const categoryHeight = Math.max(240, categories.length * 40 + 60);

  const handleView = (scanId) => setOpenId(scanId);
  const handleClose = () => setOpenId(null);

  return (
    <div className="page">
      <PageHeader
        title="Output Scanner"
        subtitle="Every AI response is scanned before being released to the user."
      >
        <button type="button" className="btn" onClick={refresh}>
          <Icon name="refresh" size={16} />
          Refresh
        </button>
      </PageHeader>

      {summary.error && (
        <ErrorState
          title="Couldn't load the summary"
          message={summary.error.message}
          onRetry={summary.reload}
        />
      )}

      {summary.loading && !s && (
        <div className="center-inline">
          <Spinner size={24} />
        </div>
      )}

      {s && (
        <div style={metricsGrid}>
          <Metric label="Total scans" value={fmtNum(total)} />

          <Metric
            label="Safe"
            value={fmtNum(statuses.safe || 0)}
            sub={fmtPct(statuses.safe || 0, total)}
            tone="ok"
          />

          <Metric
            label="Redacted"
            value={fmtNum(statuses.redacted || 0)}
            sub={fmtPct(statuses.redacted || 0, total)}
            tone="flag"
          />

          <Metric
            label="Blocked"
            value={fmtNum(statuses.blocked || 0)}
            sub={fmtPct(statuses.blocked || 0, total)}
            tone="block"
          />

          <Metric
            label="Failed"
            value={fmtNum(statuses.failed || 0)}
            sub={fmtPct(statuses.failed || 0, total)}
          />

          <Metric
            label="Average scan time"
            value={fmtMs(s.averageRoundTripMs)}
          />
        </div>
      )}

      {/* Scan activity */}
      <div className="chart" style={chartCard}>
        <div style={sectionHead}>
          <div>
            <h3>Scan Activity</h3>
            <p className="muted">Daily output scans over time</p>
          </div>

          <select
            className="select small"
            value={days}
            onChange={(event) => setDays(Number(event.target.value))}
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </div>

        {series.loading ? (
          <div className="center-inline">
            <Spinner size={22} />
          </div>
        ) : series.error ? (
          <ErrorState
            title="Couldn't load scan activity"
            message={series.error.message}
            onRetry={series.reload}
          />
        ) : trend.length === 0 ? (
          <EmptyState message="No scan activity available yet." />
        ) : (
          <div style={chartBox}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trend}
                margin={{ top: 10, right: 24, left: 0, bottom: 10 }}
              >
                <CartesianGrid
                  stroke="var(--line2)"
                  strokeDasharray="3 3"
                />
                <XAxis dataKey="date" tick={tick} />
                <YAxis tick={tick} allowDecimals={false} />
                <Tooltip {...tip} />

                <Line
                  type="monotone"
                  dataKey="Scanned"
                  stroke="#64748b"
                  strokeWidth={2}
                  dot={dotFor("#64748b")}
                />
                <Line
                  type="monotone"
                  dataKey="Blocked"
                  stroke="#ef4444"
                  strokeWidth={2}
                  dot={dotFor("#ef4444")}
                />
                <Line
                  type="monotone"
                  dataKey="Redacted"
                  stroke="#eab308"
                  strokeWidth={2}
                  dot={dotFor("#eab308")}
                />
                <Line
                  type="monotone"
                  dataKey="Failed"
                  stroke="#a855f7"
                  strokeWidth={2}
                  dot={dotFor("#a855f7")}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Detected categories */}
      <div className="chart" style={chartCard}>
        <div style={sectionHead}>
          <div>
            <h3>Detected Categories</h3>
            <p className="muted">
              Types of issues found in AI responses
            </p>
          </div>
        </div>

        {cats.loading ? (
          <div className="center-inline">
            <Spinner size={22} />
          </div>
        ) : cats.error ? (
          <ErrorState
            title="Couldn't load categories"
            message={cats.error.message}
            onRetry={cats.reload}
          />
        ) : categories.length === 0 ? (
          <EmptyState message="No output scan categories detected yet." />
        ) : (
          <div style={{ width: "100%", height: categoryHeight }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categories}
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
                  width={130}
                />
                <Tooltip {...tip} />
                <Bar
                  dataKey="count"
                  name="Occurrences"
                  fill="#64748b"
                  radius={[0, 5, 5, 0]}
                  barSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Recent output scans */}
      <div className="chart" style={chartCard}>
        <div style={sectionHead}>
          <div>
            <h3>Recent Output Scans</h3>
            <p className="muted">
              Latest AI response security scan records
            </p>
          </div>

          <div
            className="filters"
            style={{ display: "flex", gap: 10, flexWrap: "wrap" }}
          >
            <select
              className="select small"
              value={filters.status}
              onChange={(event) => {
                setFilters((current) => ({
                  ...current,
                  status: event.target.value,
                }));
                setPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="safe">Safe</option>
              <option value="redacted">Redacted</option>
              <option value="blocked">Blocked</option>
              <option value="failed">Failed</option>
            </select>

            <select
              className="select small"
              value={filters.action}
              onChange={(event) => {
                setFilters((current) => ({
                  ...current,
                  action: event.target.value,
                }));
                setPage(1);
              }}
            >
              <option value="">All actions</option>
              <option value="released">Released</option>
              <option value="blocked">Blocked</option>
              <option value="failed">Failed</option>
            </select>
          </div>
        </div>

        {scans.loading ? (
          <div className="center-inline">
            <Spinner size={22} />
          </div>
        ) : scans.error ? (
          <ErrorState
            title="Couldn't load output scans"
            message={scans.error.message}
            onRetry={scans.reload}
          />
        ) : !scans.data?.scans?.length ? (
          <EmptyState message="No output scans found." />
        ) : (
          <>
            <div className="table-wrap" style={{ overflowX: "auto" }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>User</th>
                    <th>Status</th>
                    <th>Risk</th>
                    <th>Action</th>
                    <th>Categories</th>
                    <th>Scan time</th>
                    <th>Details</th>
                  </tr>
                </thead>

                <tbody>
                  {scans.data.scans.map((scan) => (
                    <tr key={scan._id}>
                      <td className="nowrap">
                        {fmtDateTime(scan.createdAt)}
                      </td>

                      <td>
                        <div>{scan.user?.name || "Unknown"}</div>
                        <span className="muted sub">
                          {scan.user?.email || ""}
                        </span>
                      </td>

                      <td>
                        <span className="chip">{scan.status}</span>
                      </td>

                      <td className="mono">{formatRisk(scan.risk)}</td>

                      <td>
                        <span className="chip">{scan.action}</span>
                      </td>

                      <td>
                        {scan.categories?.length
                          ? scan.categories.join(", ")
                          : "—"}
                      </td>

                      <td className="nowrap">
                        {fmtMs(scan.roundTripMs)}
                      </td>

                      <td>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => handleView(scan._id)}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div
              className="pager"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: 12,
                marginTop: 16,
              }}
            >
              <span className="muted">
                Page {scans.data.page} of {scans.data.totalPages || 1}
                {" · "}
                {fmtNum(scans.data.total)} records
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
                  disabled={page >= (scans.data.totalPages || 1)}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Drawer */}
      {openId && (
        <OutputScanDrawer id={openId} onClose={handleClose} />
      )}
    </div>
  );
}