
const config = require("../config/guardConfig");

const DECISIONS = ["allow", "flag", "block"];
const MODES = ["off", "monitor", "enforce"];
const OUTPUT_STATUSES = ["safe", "redacted", "blocked"];

const fail = (error) => ({ ok: false, error });

const isTimeout = (err) =>
  err?.name === "TimeoutError" || err?.name === "AbortError";


async function scanText(
  text,
  { userId, conversationId, requestId } = {}
) {
  const started = Date.now();

  let res;

  try {
    res = await fetch(`${config.url}/scan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Guard-Key": config.key,
        ...(requestId ? { "X-Request-Id": requestId } : {}),
      },
      body: JSON.stringify({
        text,
        mode: config.mode,
        user_id: userId ? String(userId) : undefined,
        conversation_id: conversationId
          ? String(conversationId)
          : undefined,
      }),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (err) {
    if (isTimeout(err)) {
      return fail(`guard timed out after ${config.timeoutMs} ms`);
    }
    return fail("guard unreachable");
  }

  if (res.status === 401) {
    console.error("[guard] 401 Unauthorized: GUARD_KEY does not match");
    return fail("guard rejected our key (configuration error)");
  }

  if (!res.ok) {
    return fail(`guard returned HTTP ${res.status}`);
  }

  let data;

  try {
    data = await res.json();
  } catch (err) {
    if (isTimeout(err)) {
      return fail(`guard timed out after ${config.timeoutMs} ms`);
    }
    return fail("guard returned invalid JSON");
  }

  if (
    !data ||
    !DECISIONS.includes(data.decision) ||
    typeof data.risk !== "number" ||
    !Number.isFinite(data.risk) ||
    data.risk < 0 ||
    data.risk > 1 ||
    !MODES.includes(data.mode)
  ) {
    return fail("guard returned an unexpected response shape");
  }

  return {
    ok: true,
    requestId: data.request_id ?? requestId ?? null,
    decision: data.decision,
    risk: data.risk,
    mode: data.mode,
    wouldBlock: data.would_block === true,
    profile: data.profile ?? "full",
    versions: data.versions ?? {},
    signals: data.signals ?? {},
    flags: Array.isArray(data.flags) ? data.flags : [],
    timingsMs: data.timings_ms ?? {},
    latencyMs:
      typeof data.latency_ms === "number" ? data.latency_ms : null,
    version: data.version ?? null,
    roundTripMs: Date.now() - started,
  };
}


// Scan completed AI-generated output.
// This function always reports failure if the scanner is unavailable.
async function scanOutput(text, systemPrompt = "") {
  let res;

  try {
    res = await fetch(`${config.url}/scan-output`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Guard-Key": config.key,
      },
      body: JSON.stringify({
        text,
        system_prompt: systemPrompt,
      }),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (err) {
    if (isTimeout(err)) {
      return fail(`output scanner timed out after ${config.timeoutMs} ms`);
    }

    return fail("output scanner unreachable");
  }

  if (res.status === 401) {
    return fail("output scanner rejected our key");
  }

  if (!res.ok) {
    return fail(`output scanner returned HTTP ${res.status}`);
  }

  let data;

  try {
    data = await res.json();
  } catch {
    return fail("output scanner returned invalid JSON");
  }

  if (
    !data ||
    !OUTPUT_STATUSES.includes(data.status) ||
    typeof data.risk !== "number" ||
    !Number.isFinite(data.risk) ||
    data.risk < 0 ||
    data.risk > 1 ||
    !Array.isArray(data.categories) ||
    !Array.isArray(data.reasons) ||
    typeof data.redacted_text !== "string"
  ) {
    return fail("output scanner returned an unexpected response shape");
  }

  // Never accept content returned alongside a blocked decision.
  if (data.status === "blocked" && data.redacted_text !== "") {
    return fail("output scanner returned content for a blocked response");
  }

  return {
    ok: true,
    status: data.status,
    risk: data.risk,
    categories: data.categories,
    reasons: data.reasons,
    redactedText: data.redacted_text,
  };
}


module.exports = { scanText, scanOutput };
