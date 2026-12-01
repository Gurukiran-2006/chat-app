import { useEffect, useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { adminApi } from "../services/adminApi";
import { useFetch } from "../hooks/useFetch";
import { Card, EmptyState, ErrorState, Icon, PageHeader, Spinner, StatusBadge } from "../components/ui";
import { fmtDateTime, fmtDay, fmtMs, fmtNum, fmtPct } from "../utils/format";

const tick = { fill: "var(--muted)", fontSize: 12 };
const tip = {
  contentStyle: { background: "var(--panel2)", border: "1px solid var(--line2)", borderRadius: 10, color: "var(--text)", fontSize: 13 },
  labelStyle: { color: "var(--muted)" },
  cursor: { fill: "color-mix(in srgb, var(--accent) 10%, transparent)" },
};

function Metric({ label, value, sub, tone }) {
  return (
    <div className={"metric" + (tone ? ` ${tone}` : "")}>
      <span className="metric-label">{label}</span>
      <strong>{value}</strong>
      {sub && <span className="muted">{sub}</span>}
    </div>
  );
}

function Ribbon({ decisions, total }) {
  const parts = [
    ["allow", "Allowed", "var(--ok)"],
    ["flag", "Flagged", "var(--flag)"],
    ["block", "Blocked", "var(--block)"],
    ["unknown", "No verdict (guard error)", "var(--line2)"],
  ].filter(([k]) => decisions[k] > 0);

  if (!total) return null;
  return (
    <div className="ribbon-wrap">
      <div className="ribbon" role="img" aria-label="Share of scan decisions">
        {parts.map(([k, label, color]) => (
          <span key={k} style={{ width: `${(decisions[k] / total) * 100}%`, background: color }} title={`${label}: ${decisions[k]}`} />
        ))}
      </div>
      <div className="ribbon-legend">
        {parts.map(([k, label, color]) => (
          <span key={k}><i style={{ background: color }} />{label} {fmtPct(decisions[k], total)}</span>
        ))}
      </div>
    </div>
  );
}

function Meter({ value }) {
  if (typeof value !== "number") return <span className="muted">—</span>;
  const color = value >= 0.7 ? "var(--block)" : value >= 0.4 ? "var(--flag)" : "var(--ok)";
  return (
    <span className="meter-row">
      <span className="meter"><i style={{ width: `${value * 100}%`, background: color }} /></span>
      <span className="mono">{value.toFixed(2)}</span>
    </span>
  );
}

function KeyValues({ data }) {
  const entries = Object.entries(data || {});
  if (entries.length === 0) return <p className="muted">Nothing recorded.</p>;
  return (
    <dl className="kv">
      {entries.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className="mono">{typeof v === "object" && v !== null ? JSON.stringify(v) : String(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

function ScanDrawer({ id, onClose }) {
  const { data, error, loading, reload } = useFetch(() => adminApi.scan(id), [id]);
  const s = data?.scan;

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div className="scrim on" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="Scan details">
        <header className="drawer-head">
          <h2>Scan details</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button>
        </header>
        <div className="drawer-body">
          {loading && <Spinner size={22} />}
          {error && <ErrorState message={error.message} onRetry={reload} />}
          {s && (
            <>
              <div className="drawer-top">
                <StatusBadge status={s.decision || "unknown"} />
                <StatusBadge status={s.action} />
                {s.wouldBlock && <span className="badge flag"><i />Would block in enforce mode</span>}
              </div>

              <h3>Overview</h3>
              <KeyValues data={{
                time: fmtDateTime(s.createdAt),
                user: s.user ? `${s.user.name} (${s.user.email})` : "—",
                risk: typeof s.risk === "number" ? s.risk.toFixed(3) : "—",
                mode: s.mode, profile: s.profile || "—", guardVersion: s.guardVersion || "—",
                requestId: s.requestId,
                latency: fmtMs(s.latencyMs), roundTrip: fmtMs(s.roundTripMs),
              }} />

              {s.guardError && (<><h3>Guard error</h3><p className="form-error">{s.guardError}</p></>)}

              <h3>Detection categories</h3>
              {s.flags?.length ? (
                <div className="chips">{s.flags.map((f) => <span key={f} className="chip">{f}</span>)}</div>
              ) : <p className="muted">No categories were triggered.</p>}

              <h3>Signals</h3>
              <KeyValues data={s.signals} />
              <h3>Layer timings</h3>
              <KeyValues data={s.timingsMs} />
              <h3>Versions</h3>
              <KeyValues data={s.versions} />
              <p className="muted small-print">Message text is not shown here. The API leaves it out for privacy.</p>
            </>
          )}
        </div>
      </aside>
    </>
  );
}

export default function InputGuard() {
  const [days, setDays] = useState(30);
  const [filters, setFilters] = useState({ decision: "", action: "" });
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);

  const summary = useFetch(() => adminApi.summary(), []);
  const series = useFetch(() => adminApi.timeseries(days), [days]);
  const cats = useFetch(() => adminApi.categories(), []);
  const recent = useFetch(() => adminApi.scans({ page: 1, limit: 100 }), []);
  const scans = useFetch(() => adminApi.scans({ page, limit: 15, ...filters }), [page, filters.decision, filters.action]);

  const refresh = () => [summary, series, cats, recent, scans].forEach((q) => q.reload());

  const s = summary.data;
  const decisions = s?.decisions || {};
  const total = s?.totalScans || 0;

  const trend = useMemo(
    () => (series.data?.data || []).map((d) => ({ date: fmtDay(d._id), Scanned: d.total, Flagged: d.flagged, Blocked: d.blocked })),
    [series.data]
  );

  const histogram = useMemo(() => {
    const buckets = Array.from({ length: 10 }, (_, i) => ({ range: `${(i / 10).toFixed(1)}–${((i + 1) / 10).toFixed(1)}`, count: 0, i }));
    (recent.data?.scans || []).forEach((x) => {
      if (typeof x.risk === "number") buckets[Math.min(9, Math.floor(x.risk * 10))].count += 1;
    });
    return buckets;
  }, [recent.data]);

  const categories = (cats.data?.categories || []).slice(0, 10);
  const failures = (s?.actions?.failed_closed || 0) + (s?.actions?.failed_open || 0);

  const setFilter = (key) => (e) => {
    setFilters((f) => ({ ...f, [key]: e.target.value }));
    setPage(1);
  };

  return (
    <div className="page">
      <PageHeader title="Input Guard" subtitle="Every prompt scanned before it reaches the model, across all users.">
        <button className="btn" onClick={refresh}><Icon name="refresh" size={16} /> Refresh</button>
      </PageHeader>

      {summary.error && <ErrorState title="Couldn't load the summary" message={summary.error.message} onRetry={summary.reload} />}
      {summary.loading && !s && <div className="center-inline"><Spinner size={24} /></div>}

      {s && (
        <>
          <div className="metrics">
            <Metric label="Prompts scanned" value={fmtNum(total)} />
            <Metric label="Allowed" value={fmtNum(decisions.allow || 0)} sub={fmtPct(decisions.allow || 0, total)} tone="ok" />
            <Metric label="Flagged" value={fmtNum(decisions.flag || 0)} sub={fmtPct(decisions.flag || 0, total)} tone="flag" />
            <Metric label="Blocked" value={fmtNum(decisions.block || 0)} sub={fmtPct(decisions.block || 0, total)} tone="block" />
            <Metric label="Average latency" value={fmtMs(s.averageLatencyMs)} sub="Guard processing time" />
          </div>
          <Ribbon decisions={decisions} total={total} />
          {failures > 0 && (
            <p className="muted note-line">
              The guard was unavailable for {fmtNum(failures)} request{failures === 1 ? "" : "s"}
              {" "}({s.actions.failed_closed || 0} failed closed, {s.actions.failed_open || 0} failed open).
            </p>
          )}
        </>
      )}

      <Card
        title="Scans over time"
        action={
          <select className="select small" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Time range">
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        }
      >
        {series.error ? <ErrorState message={series.error.message} onRetry={series.reload} /> :
          trend.length === 0 ? <EmptyState title="No scans in this period">Scans appear here once people start chatting.</EmptyState> : (
            <div className="chart tall">
              <ResponsiveContainer>
                <LineChart data={trend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="var(--line)" vertical={false} />
                  <XAxis dataKey="date" tick={tick} tickLine={false} axisLine={{ stroke: "var(--line)" }} />
                  <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip {...tip} />
                  <Line type="monotone" dataKey="Scanned" stroke="var(--accent)" strokeWidth={2.2} dot={false} />
                  <Line type="monotone" dataKey="Flagged" stroke="var(--flag)" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="Blocked" stroke="var(--block)" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
      </Card>

      <div className="two-col">
        <Card title="Risk score distribution">
          {recent.error ? <ErrorState message={recent.error.message} onRetry={recent.reload} /> : (
            <>
              <div className="chart">
                <ResponsiveContainer>
                  <BarChart data={histogram} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid stroke="var(--line)" vertical={false} />
                    <XAxis dataKey="range" tick={{ ...tick, fontSize: 10 }} tickLine={false} axisLine={{ stroke: "var(--line)" }} interval={0} />
                    <YAxis tick={tick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <Tooltip {...tip} />
                    <Bar dataKey="count" name="Scans" radius={[4, 4, 0, 0]}>
                      {histogram.map((b) => (
                        <Cell key={b.i} fill={b.i >= 7 ? "var(--block)" : b.i >= 4 ? "var(--flag)" : "var(--ok)"} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className="muted small-print">Based on the 100 most recent scans. The API has no full-history risk endpoint yet.</p>
            </>
          )}
        </Card>

        <Card title="Detection categories">
          {cats.error ? <ErrorState message={cats.error.message} onRetry={cats.reload} /> :
            categories.length === 0 ? <EmptyState title="No categories yet">Categories show up once the guard flags a prompt.</EmptyState> : (
              <div className="chart">
                <ResponsiveContainer>
                  <BarChart data={categories} layout="vertical" margin={{ top: 4, right: 12, left: 8, bottom: 0 }}>
                    <XAxis type="number" tick={tick} tickLine={false} axisLine={false} allowDecimals={false} />
                    <YAxis type="category" dataKey="category" tick={{ ...tick, fontSize: 11 }} tickLine={false} axisLine={false} width={120} />
                    <Tooltip {...tip} />
                    <Bar dataKey="count" name="Triggers" fill="var(--accent)" radius={[0, 4, 4, 0]} barSize={14} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
        </Card>
      </div>

      <Card
        title="Recent scans"
        action={
          <div className="filters">
            <select className="select small" value={filters.decision} onChange={setFilter("decision")} aria-label="Filter by decision">
              <option value="">All decisions</option>
              <option value="allow">Allowed</option>
              <option value="flag">Flagged</option>
              <option value="block">Blocked</option>
            </select>
            <select className="select small" value={filters.action} onChange={setFilter("action")} aria-label="Filter by action">
              <option value="">All actions</option>
              <option value="allowed">Allowed through</option>
              <option value="blocked">Blocked</option>
              <option value="failed_open">Failed open</option>
              <option value="failed_closed">Failed closed</option>
            </select>
          </div>
        }
      >
        {scans.error ? <ErrorState message={scans.error.message} onRetry={scans.reload} /> :
          scans.loading && !scans.data ? <div className="center-inline"><Spinner /></div> :
            scans.data?.scans.length === 0 ? <EmptyState title="No scans match">Try clearing the filters.</EmptyState> : (
              <>
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr><th>Time</th><th>User</th><th>Decision</th><th>Risk</th><th>Action</th><th>Categories</th><th>Latency</th></tr>
                    </thead>
                    <tbody>
                      {scans.data?.scans.map((x) => (
                        <tr key={x._id} tabIndex={0} onClick={() => setOpenId(x._id)}
                          onKeyDown={(e) => e.key === "Enter" && setOpenId(x._id)}>
                          <td className="nowrap">{fmtDateTime(x.createdAt)}</td>
                          <td>{x.user?.name || "—"}<span className="muted sub">{x.user?.email}</span></td>
                          <td><StatusBadge status={x.decision || "unknown"} /></td>
                          <td><Meter value={x.risk} /></td>
                          <td><StatusBadge status={x.action} />{x.wouldBlock && x.action === "allowed" && <span className="muted sub">would block</span>}</td>
                          <td>
                            <span className="chips">
                              {(x.flags || []).slice(0, 2).map((f) => <span key={f} className="chip">{f}</span>)}
                              {(x.flags || []).length > 2 && <span className="muted">+{x.flags.length - 2}</span>}
                              {(x.flags || []).length === 0 && <span className="muted">—</span>}
                            </span>
                          </td>
                          <td className="nowrap mono">{fmtMs(x.latencyMs)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="pager">
                  <span className="muted">Page {scans.data.page} of {Math.max(1, scans.data.totalPages)} · {fmtNum(scans.data.total)} scans</span>
                  <span>
                    <button className="btn small" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
                    <button className="btn small" disabled={page >= scans.data.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
                  </span>
                </div>
              </>
            )}
      </Card>

      {openId && <ScanDrawer id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
