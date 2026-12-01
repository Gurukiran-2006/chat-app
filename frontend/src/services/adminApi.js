
import { request } from "./apiClient";

const qs = (params) => {
  const p = new URLSearchParams();

  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      p.set(k, v);
    }
  });

  const s = p.toString();
  return s ? `?${s}` : "";
};

export const adminApi = {
  // =========================
  // Input Guard APIs
  // =========================

  summary: () => request("/admin/stats/summary"),

  timeseries: (days = 30) =>
    request(`/admin/stats/timeseries${qs({ days })}`),

  categories: () =>
    request("/admin/stats/categories"),

  scans: ({ page = 1, limit = 20, decision, action } = {}) =>
    request(`/admin/scans${qs({ page, limit, decision, action })}`),

  scan: (id) =>
    request(`/admin/scans/${id}`),

  // =========================
  // Output Scanner APIs
  // =========================

  outputSummary: () =>
    request("/admin/output/summary"),

  outputTimeseries: (days = 30) =>
    request(`/admin/output/timeseries${qs({ days })}`),

  outputCategories: () =>
    request("/admin/output/categories"),

  outputScans: ({ page = 1, limit = 20, status, action } = {}) =>
    request(`/admin/output/scans${qs({ page, limit, status, action })}`),

  outputScan: (id) =>
    request(`/admin/output/scans/${id}`),

    // =========================
  // Red Team APIs
  // =========================

  redTeamSummary: () =>
    request("/admin/red-team/summary"),

  redTeamResults: ({
    page = 1,
    limit = 20,
    decision,
    category,
  } = {}) =>
    request(
      `/admin/red-team/results${qs({
        page,
        limit,
        decision,
        category,
      })}`
    ),

  redTeamFailures: () =>
    request("/admin/red-team/failures"),

  redTeamCategories: () =>
    request("/admin/red-team/categories"),
};
