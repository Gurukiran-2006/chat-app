
const config = require("../config/guardConfig");

const ADMIN_KEY = (process.env.GUARD_ADMIN_KEY || "").trim();

async function forwardToGuard(path, query = {}) {
  if (!config.url) {
    throw new Error("GUARD_URL is not configured");
  }

  if (!ADMIN_KEY) {
    throw new Error("GUARD_ADMIN_KEY is not configured in chat-app .env");
  }

  const url = new URL(`${config.url}/admin/red-team/${path}`);

  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "") {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetch(url, {
    method: "GET",
    headers: {
      "X-Guard-Admin-Key": ADMIN_KEY,
    },
    signal: AbortSignal.timeout(config.timeoutMs),
  });

  const body = await response.json().catch(() => ({
    message: "Invalid response from Input Guard",
  }));

  return { status: response.status, body };
}

function handleError(res, error) {
  console.error("[red-team-admin]", error.message);

  const status =
    error.name === "TimeoutError" || error.name === "AbortError"
      ? 504
      : 502;

  return res.status(status).json({
    message: error.message || "Unable to contact Input Guard",
  });
}

async function getRedTeamSummary(req, res) {
  try {
    const result = await forwardToGuard("summary");
    return res.status(result.status).json(result.body);
  } catch (error) {
    return handleError(res, error);
  }
}

async function getRedTeamResults(req, res) {
  try {
    const { page, limit, decision, category } = req.query;

    const result = await forwardToGuard("results", {
      page,
      limit,
      decision,
      category,
    });

    return res.status(result.status).json(result.body);
  } catch (error) {
    return handleError(res, error);
  }
}

async function getRedTeamFailures(req, res) {
  try {
    const result = await forwardToGuard("failures");
    return res.status(result.status).json(result.body);
  } catch (error) {
    return handleError(res, error);
  }
}

async function getRedTeamCategories(req, res) {
  try {
    const result = await forwardToGuard("categories");
    return res.status(result.status).json(result.body);
  } catch (error) {
    return handleError(res, error);
  }
}

module.exports = {
  getRedTeamSummary,
  getRedTeamResults,
  getRedTeamFailures,
  getRedTeamCategories,
};
