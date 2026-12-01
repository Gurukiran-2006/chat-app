const dateTime = new Intl.DateTimeFormat(undefined, {
  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
});
const day = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

export const fmtDateTime = (iso) => (iso ? dateTime.format(new Date(iso)) : "—");
export const fmtDay = (iso) => day.format(new Date(iso + "T00:00:00Z"));
export const fmtMs = (n) => (typeof n === "number" ? `${Math.round(n)} ms` : "—");
export const fmtPct = (part, whole) => (whole ? `${((part / whole) * 100).toFixed(1)}%` : "0%");
export const fmtNum = (n) => (typeof n === "number" ? n.toLocaleString() : "—");
